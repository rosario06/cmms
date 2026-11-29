# CLAUDE.md

## Architecture & Conventions
- **Backend (`/api`)**: Spring Boot + MapStruct + Liquibase migrations for all schema changes.
- **Frontend (`/frontend`)**: React + TypeScript + MUI + Redux + i18n.

### Encryption Configuration (`IntegrationConfig`)
- `INTEGRATIONS_ENCRYPTION_KEY` (Spring property `integrations.encryption-key`): Optional Base64-encoded 32-byte AES-256 key used by `com.grash.utils.SecretCipher` to encrypt/decrypt integration secrets at rest (`AES/GCM/NoPadding`).
  - **Fallback**: If `INTEGRATIONS_ENCRYPTION_KEY` is unset, blank, or invalid, `SecretCipher` automatically derives a 32-byte AES-256 key from `JWT_SECRET_KEY` (`security.jwt.token.secret-key`): using the first 32 decoded bytes if `JWT_SECRET_KEY` is Base64 with `>= 32` bytes, or its `SHA-256` digest otherwise.
- `JWT_SECRET_KEY`: Required JWT signing secret (Base64 string). Used as the automatic fallback for `SecretCipher` when `INTEGRATIONS_ENCRYPTION_KEY` is not explicitly configured.
