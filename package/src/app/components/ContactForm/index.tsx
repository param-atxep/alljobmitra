'use client'
import Link from 'next/link'
import { Icon } from '@iconify/react'

const ContactForm = () => {
  return (
    <section id='cta' className='scroll-mt-12'>
      <div className='container'>
        <div className='relative'>
          <div className='bg-gradient-to-r from-primary to-primary/80 dark:from-darkmode dark:to-darklight rounded-2xl px-8 md:px-16 py-16 md:py-20 text-center'>
            <h2 className='text-white mb-6'>Ready to Get Started?</h2>
            <p className='text-white/90 text-lg font-normal max-w-2xl mx-auto mb-12'>
              Join thousands of customers and professionals already using ALL JOB MITRA. 
              Find trusted services or start earning money today.
            </p>
            
            {/* CTA Buttons */}
            <div className='flex flex-col md:flex-row gap-4 md:gap-6 justify-center items-center flex-wrap'>
              {/* Find Services Button */}
              <Link href='/auth/signup?role=customer'>
                <button className='flex items-center gap-2 px-8 md:px-12 py-4 font-semibold text-primary border-2 border-white bg-white dark:bg-white/10 dark:border-white/30 dark:text-white hover:bg-transparent hover:text-white transition-all duration-300 rounded-lg'>
                  <Icon icon='mdi:magnify' className='text-xl' />
                  Find Services
                </button>
              </Link>

              {/* Earn Money Button */}
              <Link href='/auth/signup?role=worker'>
                <button className='flex items-center gap-2 px-8 md:px-12 py-4 font-semibold text-white border-2 border-white bg-transparent hover:bg-white hover:text-primary transition-all duration-300 rounded-lg'>
                  <Icon icon='mdi:briefcase' className='text-xl' />
                  Earn Money
                </button>
              </Link>

              {/* Sign In Button */}
              <Link href='/auth/login'>
                <button className='flex items-center gap-2 px-8 md:px-12 py-4 font-semibold text-primary bg-white/20 border-2 border-white/30 hover:bg-white/30 dark:text-white dark:bg-white/10 dark:border-white/50 dark:hover:bg-white/20 transition-all duration-300 rounded-lg'>
                  <Icon icon='mdi:login' className='text-xl' />
                  Sign In
                </button>
              </Link>
            </div>

            {/* Features List */}
            <div className='mt-12 grid md:grid-cols-3 gap-6 max-w-3xl mx-auto'>
              <div className='bg-white/10 dark:bg-white/5 rounded-lg p-4 backdrop-blur'>
                <Icon icon='mdi:check-circle' className='text-3xl text-white mx-auto mb-2' />
                <h5 className='text-white font-semibold mb-1'>100% Free</h5>
                <p className='text-white/80 text-sm'>No membership fees to join</p>
              </div>
              <div className='bg-white/10 dark:bg-white/5 rounded-lg p-4 backdrop-blur'>
                <Icon icon='mdi:shield-check' className='text-3xl text-white mx-auto mb-2' />
                <h5 className='text-white font-semibold mb-1'>Verified Users</h5>
                <p className='text-white/80 text-sm'>All professionals are verified</p>
              </div>
              <div className='bg-white/10 dark:bg-white/5 rounded-lg p-4 backdrop-blur'>
                <Icon icon='mdi:phone' className='text-3xl text-white mx-auto mb-2' />
                <h5 className='text-white font-semibold mb-1'>24/7 Support</h5>
                <p className='text-white/80 text-sm'>Always here to help you</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ContactForm
