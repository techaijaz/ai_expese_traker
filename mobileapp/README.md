# Capistat Android app

A small app next to the web app: sign in / sign up, SMS permission, home, log out. Same backend (`https://app.capistat.com/api/v1`).

## Build an APK (in Expo's cloud, no Android Studio needed)

    cd mobileapp
    npx eas-cli@latest login
    npx eas-cli@latest build -p android --profile preview

Open the link it prints on the phone, download the APK and install it.

## Google sign-in

Needs an OAuth client of type "Android" in the same Google Cloud project as the web client, with
package `com.capistat.app` and the SHA-1 of the EAS signing key (`npx eas-cli@latest credentials -p android`).

## Tests

    npm test
