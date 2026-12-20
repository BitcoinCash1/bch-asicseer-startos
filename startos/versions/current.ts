import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({
  version: '1.5.4:35',
  releaseNotes: {
    en_US: `- Connection Info no longer lists the internal bridge address (startos.internal) that external miners cannot reach on StartOS 0.4.3.`,
    es_ES: `- Información de conexión ya no muestra la dirección interna del puente (startos.internal) que los mineros externos no pueden alcanzar en StartOS 0.4.3.`,
    de_DE: `- Verbindungsinformationen zeigt die interne Bridge-Adresse (startos.internal), die externe Miner unter StartOS 0.4.3 nicht erreichen können, nicht mehr an.`,
    pl_PL: `- Informacje o połączeniu nie wyświetlają już wewnętrznego adresu mostka (startos.internal), do którego zewnętrzne koparki nie mają dostępu w StartOS 0.4.3.`,
    fr_FR: `- Infos de connexion n’affiche plus l’adresse de pont interne (startos.internal) inaccessible aux mineurs externes sous StartOS 0.4.3.`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: ALLOW_DOWNGRADE ? async () => {} : IMPOSSIBLE,
  },
})
