# Tension Sketch

An iPhone app for beginner house producers: draw how the tension should rise before the drop, see where your track falls short of your drawing, lift the gap, and learn three moves that close it. It is built with React Native and Expo (SDK 58) and runs in the Expo Go app.

## How to run it

You need Node.js 22 on the computer and the Expo Go app on an iPhone.

1. In this folder, run `npm install` (once).
2. Run `npx expo start` and scan the QR code with the iPhone's Camera app.

If the phone does not connect, for example on university Wi-Fi, run `npx expo start --tunnel` instead. If the terminal says that you need to be signed in, run `npx expo login` with the same Expo account as on the phone.

Currently only the track `house_loop_v3` with a gap in the last 4 bars (bars 13 to 16) has been tested, and it goes through the complete flow. The other tracks and gaps on other bars work, but have not been tested through the complete flow.

## AI use

The code in this repository was developed with the assistance of Claude Code and manually modified.

### Prompts

Review the Hi-Fi prototype carefully and develop a complete, fully functional app based on it.

The app should match the Hi-Fi prototype as closely as possible in terms of visual design, layout, user interface, and interactions. Ensure that all intended features and functionalities are properly implemented and fully operational.

You need to implement the drawing functionality.
