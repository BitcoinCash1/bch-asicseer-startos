import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:32',
  releaseNotes: {
    en_US: `- Knuth can be selected as the node again, next to Bitcoin Cash Node, Bitcoin Cash Daemon and Flowee the Hub. Selecting it raises a task on Knuth to turn on JSON-RPC and its full database mode.
- ASICSeer no longer has access to its node’s data volume: it reads only the network and RPC login the node publishes for its dependents. While its node is not installed or is older than Bitcoin Cash Node 29.0.0:17, Bitcoin Cash Daemon 0.22.2:8, Flowee the Hub 2026.5.2:19 or Knuth 1.10.0:1, ASICSeer does not start and says so; it starts by itself once the node is updated. Update your node first.
- The pool rejects a payout address or miner username whose checksum is wrong or that belongs to another chain.
- Miners can connect over the server’s IPv6 addresses.
- Other websites open in your browser can no longer remove workers from the dashboard or read its statistics. The dashboard no longer publishes raw share-log entries or the node’s full RPC replies, and the share logs no longer grow without limit.
- The asicseer-pool source is checked against the exact release and its developer’s signature before it is built, and the image includes the October 2026 Node.js security fixes.
- Wipe Mining State’s warning now says that it also erases the found-block list and miners’ unpaid payout credit.`,
    es_ES: `- Knuth vuelve a poder elegirse como nodo, junto a Bitcoin Cash Node, Bitcoin Cash Daemon y Flowee the Hub. Al elegirlo se crea una tarea en Knuth para activar JSON-RPC y su modo de base de datos completo.
- ASICSeer ya no tiene acceso al volumen de datos de su nodo: solo lee la red y el inicio de sesión RPC que el nodo publica para sus dependientes. Mientras su nodo no esté instalado o sea anterior a Bitcoin Cash Node 29.0.0:17, Bitcoin Cash Daemon 0.22.2:8, Flowee the Hub 2026.5.2:19 o Knuth 1.10.0:1, ASICSeer no se inicia y lo indica; se inicia solo en cuanto el nodo se actualiza. Actualice primero su nodo.
- El pool rechaza una dirección de pago o un nombre de usuario de minero cuyo checksum es incorrecto o que pertenece a otra cadena.
- Los mineros pueden conectarse a través de las direcciones IPv6 del servidor.
- Otros sitios web abiertos en su navegador ya no pueden eliminar trabajadores del panel ni leer sus estadísticas. El panel ya no publica entradas sin procesar del registro de shares ni las respuestas RPC completas del nodo, y los registros de shares ya no crecen sin límite.
- El código fuente de asicseer-pool se verifica contra la versión exacta y la firma de su desarrollador antes de compilarse, y la imagen incluye las correcciones de seguridad de Node.js de octubre de 2026.
- La advertencia de Borrar el estado de minería ahora indica que también borra la lista de bloques encontrados y el crédito de pago pendiente de los mineros.`,
    de_DE: `- Knuth kann wieder als Knoten gewählt werden, neben Bitcoin Cash Node, Bitcoin Cash Daemon und Flowee the Hub. Die Auswahl erstellt auf Knuth eine Aufgabe, JSON-RPC und den vollständigen Datenbankmodus einzuschalten.
- ASICSeer hat keinen Zugriff mehr auf das Datenvolume seines Knotens: Es liest nur das Netzwerk und die RPC-Anmeldung, die der Knoten für abhängige Dienste veröffentlicht. Solange sein Knoten nicht installiert oder älter als Bitcoin Cash Node 29.0.0:17, Bitcoin Cash Daemon 0.22.2:8, Flowee the Hub 2026.5.2:19 oder Knuth 1.10.0:1 ist, startet ASICSeer nicht und meldet das; sobald der Knoten aktualisiert ist, startet es von selbst. Aktualisieren Sie zuerst Ihren Knoten.
- Der Pool lehnt eine Auszahlungsadresse oder einen Miner-Benutzernamen ab, dessen Prüfsumme falsch ist oder der zu einer anderen Chain gehört.
- Miner können sich über die IPv6-Adressen des Servers verbinden.
- Andere in Ihrem Browser geöffnete Websites können keine Worker mehr aus dem Dashboard entfernen oder seine Statistiken lesen. Das Dashboard veröffentlicht keine rohen Share-Log-Einträge und keine vollständigen RPC-Antworten des Knotens mehr, und die Share-Logs wachsen nicht mehr unbegrenzt.
- Der Quellcode von asicseer-pool wird vor dem Bauen gegen das genaue Release und die Signatur seines Entwicklers geprüft, und das Image enthält die Node.js-Sicherheitskorrekturen vom Oktober 2026.
- Die Warnung von Mining-Statistiken löschen weist jetzt darauf hin, dass auch die Liste gefundener Blöcke und das noch nicht ausbezahlte Guthaben der Miner gelöscht werden.`,
    pl_PL: `- Knuth znów można wybrać jako węzeł, obok Bitcoin Cash Node, Bitcoin Cash Daemon i Flowee the Hub. Jego wybór tworzy na Knuth zadanie włączenia JSON-RPC i pełnego trybu bazy danych.
- ASICSeer nie ma już dostępu do woluminu danych swojego węzła: odczytuje tylko sieć i dane logowania RPC, które węzeł publikuje dla usług zależnych. Dopóki jego węzeł nie jest zainstalowany lub jest starszy niż Bitcoin Cash Node 29.0.0:17, Bitcoin Cash Daemon 0.22.2:8, Flowee the Hub 2026.5.2:19 lub Knuth 1.10.0:1, ASICSeer nie uruchamia się i o tym informuje; uruchamia się sam po aktualizacji węzła. Najpierw zaktualizuj węzeł.
- Pula odrzuca adres wypłaty lub nazwę użytkownika koparki z błędną sumą kontrolną albo należące do innego łańcucha.
- Koparki mogą łączyć się przez adresy IPv6 serwera.
- Inne strony otwarte w przeglądarce nie mogą już usuwać koparek z panelu ani odczytywać jego statystyk. Panel nie publikuje już surowych wpisów dziennika udziałów ani pełnych odpowiedzi RPC węzła, a dzienniki udziałów nie rosną już bez ograniczeń.
- Kod źródłowy asicseer-pool jest przed kompilacją sprawdzany względem dokładnego wydania i podpisu jego autora, a obraz zawiera poprawki bezpieczeństwa Node.js z października 2026.
- Ostrzeżenie akcji Wyczyść stan kopania informuje teraz, że usuwa ona też listę znalezionych bloków i niewypłacone środki koparek.`,
    fr_FR: `- Knuth peut de nouveau être choisi comme nœud, à côté de Bitcoin Cash Node, Bitcoin Cash Daemon et Flowee the Hub. Le choisir crée une tâche sur Knuth pour activer JSON-RPC et son mode de base de données complet.
- ASICSeer n’a plus accès au volume de données de son nœud : il lit seulement le réseau et l’identifiant RPC que le nœud publie pour ses dépendants. Tant que son nœud n’est pas installé ou est antérieur à Bitcoin Cash Node 29.0.0:17, Bitcoin Cash Daemon 0.22.2:8, Flowee the Hub 2026.5.2:19 ou Knuth 1.10.0:1, ASICSeer ne démarre pas et l’indique ; il démarre de lui-même une fois le nœud mis à jour. Mettez d’abord votre nœud à jour.
- Le pool refuse une adresse de paiement ou un nom d’utilisateur de mineur dont la somme de contrôle est fausse ou qui appartient à une autre chaîne.
- Les mineurs peuvent se connecter via les adresses IPv6 du serveur.
- Les autres sites ouverts dans votre navigateur ne peuvent plus retirer de mineurs du tableau de bord ni lire ses statistiques. Le tableau de bord ne publie plus d’entrées brutes du journal des shares ni les réponses RPC complètes du nœud, et les journaux de shares ne grossissent plus sans limite.
- Le code source d’asicseer-pool est vérifié par rapport à la version exacte et à la signature de son développeur avant d’être compilé, et l’image inclut les correctifs de sécurité Node.js d’octobre 2026.
- L’avertissement de Effacer l’état de minage indique désormais qu’il efface aussi la liste des blocs trouvés et le crédit de paiement non versé des mineurs.`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
