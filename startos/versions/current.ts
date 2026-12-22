import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'
import { mkdir, readdir, rename } from 'node:fs/promises'
import { sdk } from '../sdk'
import { payoutAddressTaskReplayId } from '../utils'

export const current = VersionInfo.of({
  version: '1.5.4:32',
  releaseNotes: {
    en_US: `- The dashboard’s Delete button is now Hide, and it no longer deletes the pool’s file for that address. That file holds the miner’s unpaid payout credit, which was lost if the pool restarted before writing it again. Hide only takes the address out of the worker list until its next share.
- Hide on the dashboard now also works for chipnet, testnet and regtest addresses (bchtest: and bchreg:), which it refused before.
- Connection Info no longer lists the internal bridge address (startos.internal) that external miners cannot reach on StartOS 0.4.3.
- Fix: a health check could get stuck, and stopping the service could take longer than it should.
- Fix: when the payout address and the node are on different chains, switching the node back now brings the pool up again. Before, it stayed stopped until you ran Configure.`,
    es_ES: `- El botón Delete del panel ahora es Hide y ya no borra el archivo del pool para esa dirección. Ese archivo guarda el crédito de pago pendiente del minero, que se perdía si el pool se reiniciaba antes de volver a escribirlo. Hide solo quita la dirección de la lista de workers hasta su siguiente share.
- Hide en el panel ahora también funciona con direcciones de chipnet, testnet y regtest (bchtest: y bchreg:), que antes rechazaba.
- Información de conexión ya no muestra la dirección interna del puente (startos.internal) que los mineros externos no pueden alcanzar en StartOS 0.4.3.
- Corrección: una comprobación de estado podía quedarse bloqueada y detener el servicio podía tardar más de lo debido.
- Corrección: si la dirección de pago y el nodo están en cadenas distintas, volver al nodo correcto ahora pone el pool en marcha de nuevo. Antes seguía detenido hasta ejecutar Configurar.`,
    de_DE: `- Die Schaltfläche Delete im Dashboard heißt jetzt Hide und löscht die Datei des Pools für diese Adresse nicht mehr. Diese Datei enthält das noch nicht ausbezahlte Guthaben des Miners, das verloren ging, wenn der Pool neu startete, bevor er sie wieder schrieb. Hide nimmt die Adresse nur bis zu ihrem nächsten Share aus der Worker-Liste.
- Hide im Dashboard funktioniert jetzt auch für Chipnet-, Testnet- und Regtest-Adressen (bchtest: und bchreg:), die es bisher ablehnte.
- Verbindungsinformationen zeigt die interne Bridge-Adresse (startos.internal), die externe Miner unter StartOS 0.4.3 nicht erreichen können, nicht mehr an.
- Korrektur: Eine Zustandsprüfung konnte hängen bleiben, und das Stoppen des Dienstes konnte länger dauern als nötig.
- Korrektur: Wenn Auszahlungsadresse und Node auf verschiedenen Chains liegen, läuft der Pool nach dem Zurückwechseln des Nodes jetzt wieder an. Bisher blieb er gestoppt, bis Sie Konfigurieren ausführten.`,
    pl_PL: `- Przycisk Delete w panelu nazywa się teraz Hide i nie usuwa już pliku puli dla tego adresu. Ten plik przechowuje niewypłacone środki koparki, które przepadały, jeśli pula uruchomiła się ponownie, zanim zapisała go od nowa. Hide tylko ukrywa adres na liście workerów do jego następnego udziału.
- Hide w panelu działa teraz także dla adresów chipnet, testnet i regtest (bchtest: i bchreg:), które wcześniej odrzucał.
- Informacje o połączeniu nie wyświetlają już wewnętrznego adresu mostka (startos.internal), do którego zewnętrzne koparki nie mają dostępu w StartOS 0.4.3.
- Poprawka: kontrola stanu mogła się zawiesić, a zatrzymanie usługi mogło trwać dłużej, niż powinno.
- Poprawka: gdy adres wypłat i węzeł są na różnych łańcuchach, powrót do właściwego węzła teraz ponownie uruchamia pulę. Wcześniej pozostawała zatrzymana do czasu użycia akcji Konfiguruj.`,
    fr_FR: `- Le bouton Delete du tableau de bord devient Hide et ne supprime plus le fichier du pool pour cette adresse. Ce fichier contient le crédit de paiement non versé du mineur, qui était perdu si le pool redémarrait avant de le réécrire. Hide retire seulement l’adresse de la liste des workers jusqu’à son prochain share.
- Hide dans le tableau de bord fonctionne désormais aussi pour les adresses chipnet, testnet et regtest (bchtest: et bchreg:), qu’il refusait auparavant.
- Infos de connexion n’affiche plus l’adresse de pont interne (startos.internal) inaccessible aux mineurs externes sous StartOS 0.4.3.
- Correction : une vérification d’état pouvait rester bloquée et l’arrêt du service pouvait prendre plus de temps que nécessaire.
- Correction : si l’adresse de paiement et le nœud sont sur des chaînes différentes, revenir au bon nœud relance maintenant le pool. Avant, il restait arrêté jusqu’à ce que vous exécutiez Configurer.`,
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
    down: IMPOSSIBLE,
  },
})
