import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const androidManifest = 'android/app/src/main/AndroidManifest.xml';
if (existsSync(androidManifest)) {
  let xml = readFileSync(androidManifest, 'utf8');
  if (!xml.includes('android.permission.ACCESS_FINE_LOCATION')) {
    xml = xml.replace(/(<manifest[^>]*>)/, '$1\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />');
    writeFileSync(androidManifest, xml);
  }
}

const iosInfo = 'ios/App/App/Info.plist';
if (existsSync(iosInfo)) {
  let plist = readFileSync(iosInfo, 'utf8');
  const entries = [
    ['NSLocationWhenInUseUsageDescription', 'Χρησιμοποιούμε την τοποθεσία σας για κοντινά AED και εργαλεία GPS.'],
    ['NSLocationAlwaysAndWhenInUseUsageDescription', 'Χρησιμοποιούμε την τοποθεσία σας για λειτουργίες GPS της εφαρμογής.']
  ];
  for (const [key, value] of entries) {
    if (!plist.includes(`<key>${key}</key>`)) {
      plist = plist.replace('</dict>', `  <key>${key}</key>\n  <string>${value}</string>\n</dict>`);
    }
  }
  writeFileSync(iosInfo, plist);
}
