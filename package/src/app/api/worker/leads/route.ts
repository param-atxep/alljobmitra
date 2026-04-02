import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logger } from '@/lib/logger'
import { authenticateRequest } from '@/lib/auth'

/**
 * LEAD PURCHASE API
 * Workers can purchase job leads at variable pricing (₹50-₹499)
 */

// GET /api/worker/leads - Get lead purchase options
export async function getLeadPricingOptions(req: NextRequest) {
  try {
    const leadOptions = [
      {
        quantity: 5,
        pricePerLead: 99,
        totalPrice: 495,
        savings: 0,
        validity: '7 days',
        includesBoost: false,
      },
      {
        quantity: 10,
        pricePerLead: 89,
        totalPrice: 890,
        savings: '10%',
        validity: '14 days',
        includesBoost: false,
      },
      {
        quantity: 25,
        pricePerLead: 79,
        totalPrice: 1975,
        savings: '20%',
        validity: '30 days',
        includesBoost: true,
      },
      {
        quantity: 50,
        pricePerLead: 69,
        totalPrice: 3450,
        savings: '30%',
        validity: '30 days',
        includesBoost: true,
      },
      {
        quantity: 100,
        pricePerLead: 59,
        totalPrice: 5900,
        savings: '40%',
        validity: '60 days',
        includesBoost: true,
      },
    ]

    return NextResponse.json({
      success: true,
      leadOptions,
      message: 'Available lead packages',
      note: 'Unused leads expire after their validity period. Boost includes priority in search results.',
    })
  } catch (error) {
    logger.error('Get lead pricing options failed', error)
    return NextResponse.json(
      { error: 'Failed to get lead pricing options' },
      { status: 500 }
    )
  }
}

// POST /api/worker/leads/purchase - Purchase job leads
export async function purchaseLeads(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { quantity, pricePerLead } = await req.json()

    if (!quantity || !pricePerLead) {
      return NextResponse.json(
        { error: 'Missing quantity or pricePerLead' },
        { status: 400 }
      )
    }

    // Validate amount
    if (pricePerLead < 50 || pricePerLead > 499) {
      return NextResponse.json(
        { error: 'Price per lead must be between ₹50-₹499' },
        { status: 400 }
      )
    }

    const totalAmount = quantity * pricePerLead

    // Calculate validity (days based on quantity)
    let validityDays = 7
    if (quantity > 20) validityDays = 30
    if (quantity > 50) validityDays = 60

    // Create lead transaction
    const transaction = await prisma.leadTransaction.create({
      data: {
        workerId: user.id,
        leadsCount: quantity,
        pricePerLead,
        totalAmount,
        leadsAvailable: quantity,
        leadsUsed: 0,
        status: 'COMPLETED',
        expiresAt: new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000),
      },
    })

    // Debit from wallet
    await prisma.userWallet.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        balance: -totalAmount,
      },
      update: {
        balance: { decrement: totalAmount },
      },
    })

    // Record wallet transaction
    await prisma.walletTransaction.create({
      data: {
        userId: user.id,
        type: 'LEAD_PURCHASE',
        amount: -totalAmount,
        description: `Purchased ${quantity} job leads @ ₹${pricePerLead}/lead`,
        status: 'COMPLETED',
      },
    })

    logger.business('leads_purchased', {
      workerId: user.id,
      quantity,
      totalAmount,
      expiresAt: transaction.expiresAt,
    })

    return NextResponse.json({
      success: true,
      transaction,
      message: `Successfully purchased ${quantity} leads for ₹${totalAmount}. Valid until ${transaction.expiresAt.toLocaleDateString()}`,
      leadsAvailable: quantity,
    })
  } catch (error) {
    logger.error('Lead purchase failed', error)
    return NextResponse.json({ error: 'Failed to purchase leads' }, { status: 500 })
  }
}

// GET /api/worker/leads/balance - Get current lead balance
export async function getLeadBalance(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Get all active lead transactions
    const transactions = await prisma.leadTransaction.findMany({
      where: {
        workerId: user.id,
        status: 'COMPLETED',
        expiresAt: { gt: new Date() }, // Not expired
      },
      orderBy: { expiresAt: 'asc' },
    })

    const totalAvailable = transactions.reduce((sum, t) => sum + (t.leadsAvailable || 0), 0)
    const totalUsed = transactions.reduce((sum, t) => sum + (t.leadsUsed || 0), 0)
    const totalExpired = await prisma.leadTransaction.aggregate({
      where: {
        workerId: user.id,
        status: 'COMPLETED',
        expiresAt: { lte: new Date() },
      },
      _sum: { leadsCount: true },
    })

    return NextResponse.json({
      success: true,
      balance: {
        totalAvailable,
        totalUsed,
        totalExpired: totalExpired._sum.leadsCount || 0,
      },
      transactions: transactions.map((t) => ({
        id: t.id,
        quantity: t.leadsCount,
        available: t.leadsAvailable,
        used: t.leadsUsed,
        expiresAt: t.expiresAt,
        daysRemaining: Math.ceil((t.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      })),
      message: `You have ${totalAvailable} leads available`,
    })
  } catch (error) {
    logger.error('Get lead balance failed', error)
    return NextResponse.json({ error: 'Failed to get lead balance' }, { status: 500 })
  }
}

// POST /api/worker/leads/consume - Use a lead (internal - called when job is offered)
export async function consumeLead(req: NextRequest) {
  try {
    const { workerId, jobId } = await req.json()

    if (!workerId || !jobId) {
      return NextResponse.json(
        { error: 'Missing workerId or jobId' },
        { status: 400 }
      )
    }

    // Find available lead transaction (FIFO - oldest first)
    const transaction = await prisma.leadTransaction.findFirst({
      where: {
        workerId,
        status: 'COMPLETED',
        expiresAt: { gt: new Date() },
        leadsAvailable: { gt: 0 }, // Must have leads remaining
      },
      orderBy: { expiresAt: 'asc' }, // Use ones expiring soonest first
    })

    if (!transaction) {
      return NextResponse.json(
        {
          consumed: false,
          reason: 'No available leads. Purchase more to receive job offers.',
        },
        { status: 400 }
      )
    }

    // Decrement available, increment used
    await prisma.leadTransaction.update({
      where: { id: transaction.id },
      data: {
        leadsAvailable: { decrement: 1 },
        leadsUsed: { increment: 1 },
      },
    })

    return NextResponse.json({
      success: true,
      consumed: true,
      jobId,
      leadId: transaction.id,
      leadsRemaining: transaction.leadsAvailable - 1,
      message: 'Lead consumed for job offer',
    })
  } catch (error) {
    logger.error('Lead consumption failed', error)
    return NextResponse.json({ error: 'Failed to consume lead' }, { status: 500 })
  }
}

// GET /api/worker/leads/history - Get lead usage history
export async function getLeadHistory(req: NextRequest) {
  try {
    const user = await authenticateRequest(req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const history = await prisma.leadTransaction.findMany({
      where: { workerId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    // Calculate stats
    const totalPurchased = history.reduce((sum, h) => sum + h.leadsCount, 0)
    const totalSpent = history.reduce((sum, h) => sum + h.totalAmount, 0)
    const totalUsed = history.reduce((sum, h) => sum + h.leadsUsed, 0)

    return NextResponse.json({
      success: true,
      history: history.map((h) => ({
        id: h.id,
        quantity: h.leadsCount,
        spent: h.totalAmount,
        used: h.leadsUsed,
        remaining: h.leadsAvailable,
        expiresAt: h.expiresAt,
        status: h.status,
        purchasedAt: h.createdAt,
      })),
      stats: {
        totalPurchased,
        totalSpent,
        totalUsed,
        conversionRate: totalPurchased > 0 ? ((totalUsed / totalPurchased) * 100).toFixed(1) + '%' : '0%',
        averageCostPerLead: totalPurchased > 0 ? (totalSpent / totalPurchased).toFixed(0) : 0,
      },
    })
  } catch (error) {
    logger.error('Get lead history failed', error)
    return NextResponse.json({ error: 'Failed to get lead history' }, { status: 500 })
  }
}

// POST /api/worker/leads/refund - Refund unused leads (admin)
export async function refundLeads(req: NextRequest) {
  try {
    const { leadTransactionId, reason } = await req.json()

    if (!leadTransactionId) {
      return NextResponse.json({ error: 'Missing leadTransactionId' }, { status: 400 })
    }

    const transaction = await prisma.leadTransaction.findUnique({
      where: { id: leadTransactionId },
    })

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }

    // Refund unused leads only
    const refundAmount = transaction.leadsAvailable * transaction.pricePerLead

    // Update transaction
    await prisma.leadTransaction.update({
      where: { id: leadTransactionId },
      data: {
        status: 'REFUNDED',
        leadsAvailable: 0,
      },
    })

    // Credit wallet
    await prisma.userWallet.update({
      where: { userId: transaction.workerId },
      data: {
        balance: { increment: refundAmount },
      },
    })

    // Record transaction
    await prisma.walletTransaction.create({
      data: {
        userId: transaction.workerId,
        type: 'REFUND',
        amount: refundAmount,
        description: `Refund for unused leads: ${reason || 'No reason provided'}`,
        status: 'COMPLETED',
      },
    })

    logger.business('leads_refunded', {
      transactionId: leadTransactionId,
      workerId: transaction.workerId,
      refundAmount,
      reason,
    })

    return NextResponse.json({
      success: true,
      message: `Refunded ₹${refundAmount} for ${transaction.leadsAvailable} unused leads`,
      refundAmount,
    })
  } catch (error) {
    logger.error('Lead refund failed', error)
    return NextResponse.json({ error: 'Failed to refund leads' }, { status: 500 })
  }
}

/**
 * Route handlers for API routes
 */
export const leadRoutes = {
  'GET /api/worker/leads': getLeadPricingOptions,
  'POST /api/worker/leads/purchase': purchaseLeads,
  'GET /api/worker/leads/balance': getLeadBalance,
  'POST /api/worker/leads/consume': consumeLead,
  'GET /api/worker/leads/history': getLeadHistory,
  'POST /api/worker/leads/refund': refundLeads,
}
