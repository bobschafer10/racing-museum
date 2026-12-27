import React from 'react'
import Link from 'next/link'
import HomeBase from './HomeBase'
import styles from './home.module.css'
import searchStyles from './homeSearchFix.module.css'
import roomStyles from './featuredRoomEntrance.module.css'
import { getPhotoUrl } from '@/lib/photos'

export const metadata = { alternates: { canonical: "https://www.uppermidwestautoracingmuseum.org/" } }

export const revalidate = 43200

type FeaturedRoom = {
  roomNumber: string
  category: string
  title: string
  description: string
  roomHref: string
  mainPhoto: string
  racePhoto: string
  periodProfile: string
  doorPhoto: string
  doorPhotoAlt: string
  doorPlaque: string
}

const FEATURED_ROOM: FeaturedRoom = {
  roomNumber: '004',
  category: '1999–2005',
  title: 'MARS Late Model Series',
  description:
    "Gary Vercauteren's Midwest All-Star Racing Series opened a new touring stage for local asphalt late model racers. Explore seven seasons, four champions, period photographs, race results and the original Midwest Racing News and Checkered Flag Racing News coverage.",
  roomHref: '/rooms/mars-late-model-series',
  mainPhoto: '/rooms/mars/rockford-speedway-2001-steve-rubeck.webp',
  racePhoto: '/rooms/mars/wisconsin-international-raceway-circa-2000-sillars-weinkauf.webp',
  periodProfile: 'https://newspapers.uppermidwestautoracingmuseum.org/newspapers/midwest-racing-news/1999-04-08/006.jpg',
  doorPhoto: getPhotoUrl('photos/master/wisconsin-international-raceway/2003/wisconsin-international-raceway_2003_jeff-vanoudenhoven_corey-juelich_photo_112.jpg'),
  doorPhotoAlt: 'Jeff Van Oudenhoven’s MARS late model at Wisconsin International Raceway in 2003',
  doorPlaque: 'Midwest All-Star Racing Series',
}

function FeaturedRoomEntrance({ room }: { room: FeaturedRoom }) {
  return (
    <section className={roomStyles.feature} aria-labelledby="featured-room-title">
      <div className={roomStyles.grid}>
        <div className={roomStyles.copy}>
          <div className={roomStyles.kicker}>A New Room in the Museum</div>
          <div className={roomStyles.roomLabel}>Room {room.roomNumber} • {room.category}</div>
          <h2 id="featured-room-title" className={roomStyles.title}>{room.title}</h2>
          <p className={roomStyles.description}>{room.description}</p>

          <div className={roomStyles.actions}>
            <Link href={room.roomHref} className={roomStyles.primary}>
              Enter Room {room.roomNumber} →
            </Link>
            <Link href="/rooms" className={roomStyles.secondary}>
              Explore All Museum Rooms
            </Link>
          </div>
        </div>

        <div className={roomStyles.collage} aria-hidden="true">
          <img src={room.mainPhoto} alt="" className={roomStyles.mainPortrait} style={{filter:"saturate(.8) contrast(1.04) brightness(.82)",objectPosition:"61% center"}} />
          <img src={room.racePhoto} alt="" className={roomStyles.raceInset} style={{filter:"saturate(.85) contrast(1.02)",objectPosition:"center",objectFit:"contain",background:"#201b16",width:"55%"}} />
          <img src={room.periodProfile} alt="" className={roomStyles.clippingInset} />
        </div>

        <div className={roomStyles.doorZone}>
          <span className={roomStyles.nowOpen}>Now Open</span>
          <div className={roomStyles.galleryGlow} aria-hidden="true" />
          <Link href={room.roomHref} className={roomStyles.doorLink} aria-label={`Enter Room ${room.roomNumber}: ${room.title}`}>
            <div className={roomStyles.plaque}>{room.doorPlaque}<br />{room.category}</div>
            <img src={room.doorPhoto} alt={room.doorPhotoAlt} className={roomStyles.doorPortrait} style={{filter:"saturate(.9)",objectPosition:"center",objectFit:"contain",aspectRatio:"4 / 3",width:"90%",background:"#181711"}} />
            <div className={roomStyles.roomNumber}>ROOM {room.roomNumber}</div>
          </Link>
        </div>
      </div>
    </section>
  )
}

function HallOfFameHomeFeature() {
  return (
    <section className={`${styles.section} hof-home-section`} aria-labelledby="hof-home-title">
      <Link href="/hall-of-fame" className="hof-home-card">
        <div className="hof-home-copy">
          <div className="hof-kicker">A New Room in the Museum</div>
          <h2 id="hof-home-title">Upper Midwest Auto Racing Museum Hall of Fame</h2>
          <p>
            A highly selective Hall honoring the competitors and contributors whose accomplishments,
            influence, and lasting impact helped define auto racing in the Upper Midwest.
          </p>
          <span className="hof-home-cta">Preview the Hall →</span>
        </div>

        <div className="hof-home-door-zone" aria-hidden="true">
          <div className="hof-home-door-sign">Hall of Fame</div>
          <div className="hof-home-door-sub">Legends deserve a place in racing history.</div>
          <div className="hof-tape hof-tape-home">
            Hall of Fame — Coming Soon • Hall of Fame — Coming Soon
          </div>
        </div>
      </Link>
    </section>
  )
}

function polishDriverSearch(node: React.ReactNode): React.ReactNode {
  if (!React.isValidElement(node)) return node

  const element = node as React.ReactElement<any>

  if (element.props.className === styles.searchForm) {
    const children = React.Children.toArray(element.props.children)
    const input = children.find(
      (child) => React.isValidElement(child) && child.type === 'input',
    ) as React.ReactElement<any> | undefined
    const button = children.find(
      (child) => React.isValidElement(child) && child.type === 'button',
    ) as React.ReactElement<any> | undefined

    return React.cloneElement(
      element,
      {
        className: `${styles.searchForm} ${searchStyles.form}`,
        'aria-label': 'Search the driver archive',
      },
      <label key="driver-search-label" className={searchStyles.label} htmlFor="home-driver-search">
        Search the Driver Archive
      </label>,
      input
        ? React.cloneElement(input, {
            key: 'driver-search-input',
            id: 'home-driver-search',
            className: `${input.props.className || ''} ${searchStyles.input}`.trim(),
          })
        : null,
      button
        ? React.cloneElement(button, {
            key: 'driver-search-button',
            className: `${button.props.className || ''} ${searchStyles.button}`.trim(),
          })
        : null,
    )
  }

  if (element.props.children == null) return element

  return React.cloneElement(
    element,
    undefined,
    React.Children.map(element.props.children, polishDriverSearch),
  )
}

export default async function Home() {
  const original = polishDriverSearch((await HomeBase()) as React.ReactElement<any>) as React.ReactElement<any>
  const mainChildren = React.Children.toArray(original.props.children)

  const shellIndex = mainChildren.findIndex(
    (child) => React.isValidElement(child) && (child as React.ReactElement<any>).props.className === styles.shell,
  )

  if (shellIndex === -1) return original

  const shell = mainChildren[shellIndex] as React.ReactElement<any>
  const shellChildren = React.Children.toArray(shell.props.children)

  shellChildren.unshift(<FeaturedRoomEntrance key="featured-room-entrance" room={FEATURED_ROOM} />)

  // Research Center, Explore the Museum, then the Hall of Fame entrance.
  shellChildren.splice(2, 0, <HallOfFameHomeFeature key="hall-of-fame-home-feature" />)

  mainChildren[shellIndex] = React.cloneElement(shell, undefined, ...shellChildren)
  return React.cloneElement(original, undefined, ...mainChildren)
}
