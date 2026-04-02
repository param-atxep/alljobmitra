import Link from 'next/link'
import Image from 'next/image'

const Logo = () => {
  return (
    <Link href='/' className='flex items-center gap-2'>
      <div className='flex items-center'>
        <span className='text-xl md:text-2xl font-bold text-primary dark:text-white'>
          ALL JOB
        </span>
        <span className='text-xl md:text-2xl font-bold text-darkblue dark:text-white ml-1'>
          MITRA
        </span>
      </div>
    </Link>
  )
}

export default Logo
