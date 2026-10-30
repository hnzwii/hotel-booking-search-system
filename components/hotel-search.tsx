'use client'

import { FormEvent, useMemo, useState } from 'react'
import { CalendarDays, ChevronDown, Hotel, LoaderCircle, Search, Users, Wifi, Coffee, Waves } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Room = {
  room_id: string | number
  room_number: string | number
  type_name: string
  capacity: number
  base_rate: number
}

const formatDate = (value: string) => {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

const formatPrice = (value: number) => new Intl.NumberFormat('en-US').format(value)

export default function HotelSearch() {
  const today = useMemo(() => new Date().toISOString().split('T')[0], [])
  const [checkIn, setCheckIn] = useState(today)
  const [checkOut, setCheckOut] = useState('')
  const [guests, setGuests] = useState('2')
  const [rooms, setRooms] = useState<Room[]>([])
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const guestCount = Number(guests)

    if (!checkIn || !checkOut) {
      setError('Please choose both check-in and check-out dates.')
      return
    }
    if (checkOut <= checkIn) {
      setError('Check-out must be after check-in.')
      return
    }
    if (!Number.isInteger(guestCount) || guestCount <= 0) {
      setError('Guest count must be a positive number.')
      return
    }

    setIsLoading(true)
    setHasSearched(true)
    const supabase = createClient()
    const { data, error: rpcError } = await supabase.rpc('search_available_rooms', {
      p_check_in: checkIn,
      p_check_out: checkOut,
      p_guests: guestCount,
    })

    if (rpcError) {
      setRooms([])
      setError(rpcError.message || 'We could not search rooms right now. Please try again.')
    } else {
      setRooms((data ?? []) as Room[])
    }
    setIsLoading(false)
  }

  return (
    <main className="min-h-screen bg-[#f5f3ef] text-[#252422]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <a href="#top" className="flex items-center gap-3" aria-label="Luma Hotel home">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#252422] text-[#f5f3ef]"><Hotel aria-hidden="true" /></span>
          <span className="font-serif text-xl tracking-tight">Luma Hotel</span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-[#6d6962] md:flex" aria-label="Main navigation">
          <a className="transition-colors hover:text-[#252422]" href="#rooms">Rooms</a>
          <a className="transition-colors hover:text-[#252422]" href="#experience">The experience</a>
          <a className="transition-colors hover:text-[#252422]" href="#contact">Contact</a>
        </nav>
        <a href="#rooms" className="rounded-full border border-[#c9c5bc] px-4 py-2 text-sm font-medium transition-colors hover:bg-white">Explore rooms</a>
      </header>

      <section id="top" className="mx-auto grid max-w-7xl gap-12 px-6 pb-14 pt-10 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:px-10 lg:pb-24 lg:pt-16">
        <div>
          <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.24em] text-[#9a6b3f]"><span className="h-px w-10 bg-[#9a6b3f]" />Stay somewhere memorable</p>
          <h1 className="max-w-xl font-serif text-5xl leading-[0.98] tracking-[-0.04em] sm:text-7xl">Make room for <em className="font-normal text-[#9a6b3f]">slow mornings.</em></h1>
          <p className="mt-7 max-w-md text-base leading-7 text-[#6d6962]">A quiet corner of the city, considered down to the smallest detail. Find your room and settle into the Luma way of staying.</p>
        </div>
        <div className="relative min-h-[300px] overflow-hidden rounded-[2rem] bg-[#d6c8b5] p-8 sm:min-h-[390px] lg:min-h-[440px]">
          <div className="absolute -right-14 -top-16 size-64 rounded-full border-[26px] border-[#bba487]/50" />
          <div className="absolute bottom-[-20%] left-[10%] h-[75%] w-[80%] rounded-t-[50%] bg-[#8f6f51]/70" />
          <div className="absolute bottom-[16%] left-[25%] h-2/5 w-1/2 rounded-t-[48%] bg-[#e9dfd2]/80" />
          <div className="absolute bottom-[12%] left-[12%] h-3 w-3/4 rounded-full bg-[#72553d]/40 blur-sm" />
          <span className="relative z-10 text-xs font-medium uppercase tracking-[0.2em] text-[#6f553e]">Est. 1987 · Almaty</span>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 lg:px-10" aria-labelledby="search-heading">
        <div className="rounded-[1.5rem] bg-[#252422] p-5 text-[#f5f3ef] shadow-xl shadow-[#252422]/10 sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div><p className="text-xs uppercase tracking-[0.2em] text-[#b9aa98]">Plan your stay</p><h2 id="search-heading" className="mt-1 font-serif text-2xl">Find your room</h2></div>
            <span className="hidden text-sm text-[#aaa39a] sm:block">Best rates, always direct</span>
          </div>
          <form onSubmit={handleSearch} className="grid gap-3 lg:grid-cols-[1fr_1fr_.8fr_auto]">
            <label className="group rounded-xl border border-[#5a5752] bg-[#302f2c] px-4 py-3 focus-within:border-[#c6a47e]">
              <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#aaa39a]"><CalendarDays aria-hidden="true" />Check-in</span>
              <input required min={today} type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="mt-2 w-full bg-transparent text-sm text-[#f5f3ef] outline-none [color-scheme:dark]" />
            </label>
            <label className="group rounded-xl border border-[#5a5752] bg-[#302f2c] px-4 py-3 focus-within:border-[#c6a47e]">
              <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#aaa39a]"><CalendarDays aria-hidden="true" />Check-out</span>
              <input required min={checkIn} type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className="mt-2 w-full bg-transparent text-sm text-[#f5f3ef] outline-none [color-scheme:dark]" />
            </label>
            <label className="group rounded-xl border border-[#5a5752] bg-[#302f2c] px-4 py-3 focus-within:border-[#c6a47e]">
              <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#aaa39a]"><Users aria-hidden="true" />Guests</span>
              <input required min="1" step="1" type="number" value={guests} onChange={(event) => setGuests(event.target.value)} className="mt-2 w-full bg-transparent text-sm text-[#f5f3ef] outline-none" />
            </label>
            <button disabled={isLoading} type="submit" className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#c6a47e] px-7 text-sm font-semibold text-[#252422] transition-colors hover:bg-[#d6b792] disabled:cursor-wait disabled:opacity-70">{isLoading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}Search rooms</button>
          </form>
          {error && <p role="alert" className="mt-4 rounded-lg border border-[#a76559]/50 bg-[#6d3f38]/40 px-4 py-3 text-sm text-[#f3c8bc]">{error}</p>}
        </div>
      </section>

      <section id="rooms" className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-24" aria-live="polite">
        <div className="mb-8 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9a6b3f]">Available rooms</p><h2 className="mt-2 font-serif text-4xl tracking-tight">A good night&apos;s stay</h2></div>{hasSearched && !isLoading && <p className="text-sm text-[#6d6962]">{rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} found</p>}</div>
        {!hasSearched && <div className="rounded-2xl border border-dashed border-[#c9c5bc] px-6 py-16 text-center"><Search className="mx-auto text-[#9a6b3f]" aria-hidden="true" /><p className="mt-4 font-serif text-2xl">Your stay starts here</p><p className="mt-2 text-sm text-[#6d6962]">Choose your dates above to see available rooms.</p></div>}
        {isLoading && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-[#e5e0d8]" />)}</div>}
        {hasSearched && !isLoading && !error && rooms.length === 0 && <div className="rounded-2xl border border-dashed border-[#c9c5bc] px-6 py-16 text-center"><p className="font-serif text-2xl">No rooms available for these dates</p><p className="mt-2 text-sm text-[#6d6962]">Try different dates or a smaller guest count.</p></div>}
        {!isLoading && rooms.length > 0 && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{rooms.map((room) => <article key={room.room_id} className="group overflow-hidden rounded-2xl border border-[#ddd8cf] bg-[#fbfaf8] transition-shadow hover:shadow-lg hover:shadow-[#252422]/5"><div className="relative flex h-36 items-end justify-between overflow-hidden bg-[#d8cbbb] p-5"><div className="absolute -right-10 -top-12 size-44 rounded-full border-[18px] border-[#b29370]/40" /><div className="absolute bottom-[-40%] left-[20%] size-48 rounded-t-full bg-[#aa8763]/60" /><span className="relative z-10 rounded-full bg-[#f5f3ef]/80 px-3 py-1 text-xs font-medium text-[#5c4937]">Room {room.room_number}</span><span className="relative z-10 text-xs uppercase tracking-widest text-[#6c5640]">Luma</span></div><div className="p-5"><div className="flex items-start justify-between gap-4"><div><h3 className="font-serif text-2xl">{room.type_name}</h3><p className="mt-1 text-sm text-[#6d6962]">Up to {room.capacity} guests</p></div><p className="text-right"><span className="font-serif text-xl">{formatPrice(Number(room.base_rate))}</span><span className="block text-xs text-[#6d6962]">KZT / night</span></p></div><div className="mt-5 flex items-center gap-4 border-t border-[#e5e0d8] pt-4 text-xs text-[#6d6962]"><span className="flex items-center gap-1.5"><Wifi aria-hidden="true" />Wi-Fi</span><span className="flex items-center gap-1.5"><Coffee aria-hidden="true" />Breakfast</span><span className="flex items-center gap-1.5"><Waves aria-hidden="true" />Spa access</span></div></div></article>)}</div>}
      </section>

      <footer id="contact" className="border-t border-[#ddd8cf] px-6 py-8 text-sm text-[#6d6962] lg:px-10"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 sm:flex-row"><span className="font-serif text-base text-[#252422]">Luma Hotel</span><span>Almaty, Kazakhstan · hello@lumahotel.kz</span></div></footer>
    </main>
  )
}
