import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:33',
  releaseNotes: {
    en_US: `- The dashboard’s Delete button is now Hide, and it no longer deletes the pool’s file for that address. That file holds the miner’s unpaid payout credit, which was lost if the pool restarted before writing it again. Hide only takes the address out of the worker list until its next share.`,
    es_ES: `- El botón Delete del panel ahora es Hide y ya no borra el archivo del pool para esa dirección. Ese archivo guarda el crédito de pago pendiente del minero, que se perdía si el pool se reiniciaba antes de volver a escribirlo. Hide solo quita la dirección de la lista de workers hasta su siguiente share.`,
    de_DE: `- Die Schaltfläche Delete im Dashboard heißt jetzt Hide und löscht die Datei des Pools für diese Adresse nicht mehr. Diese Datei enthält das noch nicht ausbezahlte Guthaben des Miners, das verloren ging, wenn der Pool neu startete, bevor er sie wieder schrieb. Hide nimmt die Adresse nur bis zu ihrem nächsten Share aus der Worker-Liste.`,
    pl_PL: `- Przycisk Delete w panelu nazywa się teraz Hide i nie usuwa już pliku puli dla tego adresu. Ten plik przechowuje niewypłacone środki koparki, które przepadały, jeśli pula uruchomiła się ponownie, zanim zapisała go od nowa. Hide tylko ukrywa adres na liście workerów do jego następnego udziału.`,
    fr_FR: `- Le bouton Delete du tableau de bord devient Hide et ne supprime plus le fichier du pool pour cette adresse. Ce fichier contient le crédit de paiement non versé du mineur, qui était perdu si le pool redémarrait avant de le réécrire. Hide retire seulement l’adresse de la liste des workers jusqu’à son prochain share.`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
