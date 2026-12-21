# Signing the Windows installer

Windows shows a "Windows protected your PC" warning, and some antivirus tools flag the app, because the installer is not signed. The release workflow signs it with Azure Artifact Signing as soon as the secrets below are added. Until then it builds unsigned, exactly as before, and shows a warning in the workflow run.

## One-time setup in Azure

1. Create an Azure Artifact Signing account (about USD 9.99 a month) and pass identity validation, as a company (needs a D-U-N-S number) or as an individual in Canada or the US. The validated name is what Windows shows as the publisher.
2. Create a certificate profile of type Public Trust.
3. Create an app registration in Microsoft Entra ID, give it a client secret, and give it the "Artifact Signing Certificate Profile Signer" role on the signing account.

## GitHub Actions secrets

Add these in the repo's Settings, Secrets and variables, Actions. All seven are needed; with only some of them the release stops and nothing is published.

| Secret | Value |
| --- | --- |
| `AZURE_TENANT_ID` | Directory (tenant) ID of the app registration |
| `AZURE_CLIENT_ID` | Application (client) ID of the app registration |
| `AZURE_CLIENT_SECRET` | The client secret value |
| `AZURE_SIGN_ENDPOINT` | The signing account's endpoint, for example `https://eus.codesigning.azure.net` |
| `AZURE_SIGN_ACCOUNT` | The signing account name |
| `AZURE_SIGN_PROFILE` | The certificate profile name |
| `AZURE_PUBLISHER_NAME` | The validated name, exactly as it appears on the certificate |

After a signed release, the workflow checks the installer's signature and stops if it is not valid.

## Notes

- Use the same publisher name for every release. Updates check it, and Windows builds trust in a publisher over time, so the SmartScreen warning fades as people download signed versions.
- Copies installed before signing update to the signed version normally.
- Keep `UPDATES_TOKEN` a fine-grained token that can only write to the public updates repo, with an expiry date.

# Signing and notarizing the Mac app

macOS blocks the app today because it only has an ad-hoc signature. The release workflow signs it with a Developer ID certificate and sends it to Apple for notarization as soon as the six secrets below are added. Until then it builds as before, with a warning in the workflow run.

## One-time setup with Apple

1. Join the Apple Developer Program (USD 99 a year), as a company (needs a D-U-N-S number) or as an individual. The enrolled name is the publisher users see.
2. Create a "Developer ID Application" certificate, export it with its private key as a .p12 file with a password, and convert it to one line of text: `base64 -i cert.p12 | pbcopy`.
3. In App Store Connect, Users and Access, Integrations, create an API key with the Developer role. Download the .p8 file and note the key ID and the issuer ID.

## GitHub Actions secrets

All six are needed; with only some of them the release stops and nothing is published.

| Secret | Value |
| --- | --- |
| `MAC_CERT_P12_BASE64` | The .p12 file as base64 text |
| `MAC_CERT_PASSWORD` | The .p12 password |
| `APPLE_TEAM_ID` | The 10-character team ID from the Apple Developer account |
| `APPLE_API_KEY_P8` | The whole text of the .p8 file |
| `APPLE_API_KEY_ID` | The API key ID |
| `APPLE_API_ISSUER` | The issuer ID |

A signed build turns on Apple's hardened runtime and is checked with `spctl` and `stapler` before anything is published.

## Notes

- Mac copies with the ad-hoc signature probably cannot update themselves to the signed version. Those users download the new version once from the site.
