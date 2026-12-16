// La carte des joueurs : Leaflet via react-leaflet, tuiles OpenStreetMap assombries en CSS (pas de clé d'API), un cercle par joueur localisé.
// CircleMarker plutôt que Marker : pas d'icône image à empaqueter, et la couleur du joueur se voit.

import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { useEffect } from 'react'
import { latLngBounds } from 'leaflet'
import { formatDistance, haversineKm } from '../../../../shared/src/geo.ts'
import type { Presence } from '../../../../shared/src/protocol.ts'

type Props = { readonly players: readonly Presence[] }
type MapProps = Props & { readonly you: string | null }

/** Un composant sans rendu qui recadre la carte quand la liste des positions change. */
function FitToPlayers({ players }: Props) {
  const map = useMap()
  useEffect(() => {
    const points = players.flatMap((p) => (p.position ? [[p.position.lat, p.position.lon] as [number, number]] : []))
    if (points.length === 0) return
    if (points.length === 1) map.setView(points[0], 10)
    else map.fitBounds(latLngBounds(points).pad(0.3))
  }, [players, map])
  return null
}

export function PlayersMap({ players, you }: MapProps) {
  const located = players.filter((p) => p.position !== undefined)
  const mine = players.find((p) => p.id === you)?.position
  return (
    <div className="map">
      <MapContainer center={[46.5, 2.5]} zoom={5} scrollWheelZoom={false} style={{ height: 260 }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="dark-tiles"
        />
        {located.map((p) => (
          <CircleMarker
            key={p.id}
            center={[p.position?.lat ?? 0, p.position?.lon ?? 0]}
            radius={9}
            pathOptions={{ color: p.color, fillColor: p.color, fillOpacity: 0.7 }}
          >
            <Popup>
              {p.name} · ≈ {Math.round(p.position?.accuracy ?? 0)} m
              {p.id !== you && mine !== undefined && p.position !== undefined && (
                <> · à {formatDistance(haversineKm(mine, p.position))}</>
              )}
            </Popup>
          </CircleMarker>
        ))}
        <FitToPlayers players={located} />
      </MapContainer>
      <p className="muted">
        {located.length} joueur(s) localisé(s) sur {players.length}
      </p>
    </div>
  )
}
