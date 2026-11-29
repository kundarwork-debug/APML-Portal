import './infinite-slider.css'

export function InfiniteSlider({ children, gap = 24, reverse = false, className = '' }) {
  return (
    <div className={`infinite-slider ${reverse ? 'is-reverse' : ''} ${className}`.trim()} style={{ '--slider-gap': `${gap}px` }}>
      <div className="infinite-slider-track">
        <div className="infinite-slider-group">{children}</div>
        <div className="infinite-slider-group" aria-hidden="true" inert="">
          {children}
        </div>
      </div>
    </div>
  )
}
