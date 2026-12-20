EIRVAN FOODS — PRIVATE CREDENTIALS DIRECTORY
===========================================

Place your Google Cloud / Firebase Service Account JSON key here on IONOS:

  /private/credentials/service-account.json

Requirements:
1. Download the JSON key from Google Cloud Console -> IAM & Admin -> Service Accounts
   for Firebase project `gen-lang-client-0351129330` (least-privilege role: Cloud Datastore User `roles/datastore.user`).
2. Never upload `service-account.json` inside `/public_html/`.
3. Set restrictive file permissions via FileZilla / SSH: `chmod 600` (readable/writable only by owner).
