import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { mkdir, readdir, rename } from 'node:fs/promises'
import { sdk } from '../sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:36',
  releaseNotes: {
    en_US: `- Hidden workers left over from an older version are now moved before the pool starts. Before, the pool could start first and list each of them as a miner.
- When no mining address can be shown, Connection Info now points to the Interfaces tab instead of telling you to start a pool that is already running.`,
    es_ES: `- Los workers ocultos que dejó una versión anterior se mueven ahora antes de que arranque el pool. Antes el pool podía arrancar primero y mostrar cada uno como un minero.
- Cuando no hay ninguna dirección de minería que mostrar, Información de conexión remite ahora a la pestaña Interfaces en lugar de pedirte que inicies un pool que ya está en marcha.`,
    de_DE: `- Ausgeblendete Worker aus einer älteren Version werden jetzt verschoben, bevor der Pool startet. Bisher konnte der Pool zuerst starten und jeden davon als Miner anzeigen.
- Wenn keine Mining-Adresse angezeigt werden kann, verweist Verbindungsinformationen jetzt auf den Tab Schnittstellen, statt zum Start eines bereits laufenden Pools aufzufordern.`,
    pl_PL: `- Ukryte workery pozostałe po starszej wersji są teraz przenoszone przed uruchomieniem puli. Wcześniej pula mogła uruchomić się pierwsza i pokazać każdy z nich jako koparkę.
- Gdy nie ma adresu wydobywczego do pokazania, Informacje o połączeniu odsyłają teraz do karty Interfejsy, zamiast kazać uruchomić pulę, która już działa.`,
    fr_FR: `- Les workers masqués laissés par une ancienne version sont désormais déplacés avant le démarrage du pool. Auparavant, le pool pouvait démarrer en premier et afficher chacun d’eux comme un mineur.
- Quand aucune adresse de minage ne peut être affichée, Infos de connexion renvoie désormais à l’onglet Interfaces au lieu de vous demander de démarrer un pool déjà en marche.`,
  },
  migrations: {
    up: async () => {
      // The pool treats dotfiles in users/ as user records at startup.
      const logDir = sdk.volumes.main.subpath('pool/log')
      const usersDir = `${logDir}/users`
      const hiddenDir = `${logDir}/hidden`
      const prefix = '.tomb.'
      const entries = await readdir(usersDir, { withFileTypes: true }).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code === 'ENOENT') return []
          throw error
        },
      )
      const markers = entries.filter(
        (entry) => entry.isFile() && entry.name.startsWith(prefix),
      )
      if (!markers.length) return

      await mkdir(hiddenDir, { recursive: true })
      for (const { name } of markers) {
        const address = name.slice(prefix.length)
        await rename(`${usersDir}/${name}`, `${hiddenDir}/${address}`)
      }
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
