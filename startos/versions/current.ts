import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { mkdir, readdir, rename } from 'node:fs/promises'
import { sdk } from '../sdk'
import { payoutAddressTaskReplayId } from '../utils'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:38',
  releaseNotes: {
    en_US: `- Fix: a health check could get stuck, and stopping the service could take longer than it should.
- Fix: when the payout address and the node are on different chains, switching the node back now brings the pool up again. Before, it stayed stopped until you ran Configure.
- Fix: miners now get new work right after a new block. Before, they could keep working on the old block for up to 35 seconds.
- Fix: the health checks no longer show a stopped node as fine, and they recover soon after the node is back.
- Fix: the dashboard counted orphaned blocks as found, and Round Progress and Luck were wrong after the first found block.
- The pool's log of the previous run is kept.
- The Configure form now states the developer donation correctly: a fifth of the pool fee, not a tenth.
- The package shows the logo of the ASICSeer project.`,
    es_ES: `- Corrección: una comprobación de estado podía quedarse bloqueada y detener el servicio podía tardar más de lo debido.
- Corrección: si la dirección de pago y el nodo están en cadenas distintas, volver al nodo correcto ahora pone el pool en marcha de nuevo. Antes seguía detenido hasta ejecutar Configurar.
- Corrección: los mineros reciben ahora trabajo nuevo justo después de un bloque nuevo. Antes podían seguir trabajando en el bloque anterior hasta 35 segundos.
- Corrección: las comprobaciones de estado ya no muestran como correcto un nodo detenido, y se recuperan poco después de que el nodo vuelva.
- Corrección: el panel contaba los bloques huérfanos como encontrados, y el progreso de la ronda y la suerte eran incorrectos tras el primer bloque encontrado.
- Se conserva el registro del pool de la ejecución anterior.
- El formulario Configurar indica ahora bien la donación a los desarrolladores: una quinta parte de la comisión del pool, no una décima.
- El paquete muestra el logotipo del proyecto ASICSeer.`,
    de_DE: `- Korrektur: Eine Zustandsprüfung konnte hängen bleiben, und das Stoppen des Dienstes konnte länger dauern als nötig.
- Korrektur: Wenn Auszahlungsadresse und Node auf verschiedenen Chains liegen, läuft der Pool nach dem Zurückwechseln des Nodes jetzt wieder an. Bisher blieb er gestoppt, bis Sie Konfigurieren ausführten.
- Korrektur: Miner erhalten jetzt direkt nach einem neuen Block neue Arbeit. Bisher konnten sie bis zu 35 Sekunden am alten Block weiterarbeiten.
- Korrektur: Die Zustandsprüfungen zeigen einen gestoppten Node nicht mehr als in Ordnung an und erholen sich kurz nach seiner Rückkehr.
- Korrektur: Das Dashboard zählte verwaiste Blöcke als gefunden, und Rundenfortschritt und Glück waren nach dem ersten gefundenen Block falsch.
- Das Pool-Log des vorherigen Laufs bleibt erhalten.
- Das Formular Konfigurieren nennt die Entwicklerspende jetzt richtig: ein Fünftel der Poolgebühr, nicht ein Zehntel.
- Das Paket zeigt das Logo des Projekts ASICSeer.`,
    pl_PL: `- Poprawka: kontrola stanu mogła się zawiesić, a zatrzymanie usługi mogło trwać dłużej, niż powinno.
- Poprawka: gdy adres wypłat i węzeł są na różnych łańcuchach, powrót do właściwego węzła teraz ponownie uruchamia pulę. Wcześniej pozostawała zatrzymana do czasu użycia akcji Konfiguruj.
- Poprawka: koparki dostają teraz nową pracę zaraz po nowym bloku. Wcześniej mogły pracować nad starym blokiem jeszcze przez 35 sekund.
- Poprawka: kontrole stanu nie pokazują już zatrzymanego węzła jako sprawnego i wracają do normy wkrótce po jego powrocie.
- Poprawka: panel liczył osierocone bloki jako znalezione, a postęp rundy i szczęście były błędne po pierwszym znalezionym bloku.
- Dziennik kopalni z poprzedniego uruchomienia jest zachowywany.
- Formularz Konfiguruj podaje teraz poprawną darowiznę dla twórców: jedną piątą prowizji kopalni, a nie jedną dziesiątą.
- Pakiet pokazuje logo projektu ASICSeer.`,
    fr_FR: `- Correction : une vérification d’état pouvait rester bloquée et l’arrêt du service pouvait prendre plus de temps que nécessaire.
- Correction : si l’adresse de paiement et le nœud sont sur des chaînes différentes, revenir au bon nœud relance maintenant le pool. Avant, il restait arrêté jusqu’à ce que vous exécutiez Configurer.
- Correction : les mineurs reçoivent désormais du nouveau travail juste après un nouveau bloc. Avant, ils pouvaient continuer sur l’ancien bloc jusqu’à 35 secondes.
- Correction : les vérifications d’état n’indiquent plus qu’un nœud arrêté fonctionne, et elles se rétablissent peu après son retour.
- Correction : le tableau de bord comptait les blocs orphelins comme trouvés, et la progression du round et la chance étaient fausses après le premier bloc trouvé.
- Le journal du pool de l’exécution précédente est conservé.
- Le formulaire Configurer indique désormais correctement le don aux développeurs : un cinquième des frais du pool, et non un dixième.
- Le paquet affiche le logo du projet ASICSeer.`,
  },
  migrations: {
    up: async ({ effects }) => {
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
      if (markers.length) {
        await mkdir(hiddenDir, { recursive: true })
        for (const { name } of markers) {
          const address = name.slice(prefix.length)
          await rename(`${usersDir}/${name}`, `${hiddenDir}/${address}`)
        }
      }
      await sdk.action.clearTask(effects, payoutAddressTaskReplayId)
    },
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
