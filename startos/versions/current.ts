import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:34',
  releaseNotes: {
    en_US: `- Hide on the dashboard now also works for chipnet, testnet and regtest addresses (bchtest: and bchreg:), which it refused before.`,
    es_ES: `- Hide en el panel ahora también funciona con direcciones de chipnet, testnet y regtest (bchtest: y bchreg:), que antes rechazaba.`,
    de_DE: `- Hide im Dashboard funktioniert jetzt auch für Chipnet-, Testnet- und Regtest-Adressen (bchtest: und bchreg:), die es bisher ablehnte.`,
    pl_PL: `- Hide w panelu działa teraz także dla adresów chipnet, testnet i regtest (bchtest: i bchreg:), które wcześniej odrzucał.`,
    fr_FR: `- Hide dans le tableau de bord fonctionne désormais aussi pour les adresses chipnet, testnet et regtest (bchtest: et bchreg:), qu’il refusait auparavant.`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
