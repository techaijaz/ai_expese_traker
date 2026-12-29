import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg'
import { theme } from '../theme'
import { ICONS } from './icons'

const SHAPES = { path: Path, rect: Rect, circle: Circle, ellipse: Ellipse, line: Line, polyline: Polyline, polygon: Polygon }

export default function Icon({ name, size = 20, color = theme.text, strokeWidth = 2 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] || []).map(([shape, attrs], i) => {
        const Shape = SHAPES[shape]
        return Shape ? <Shape key={i} {...attrs} /> : null
      })}
    </Svg>
  )
}
