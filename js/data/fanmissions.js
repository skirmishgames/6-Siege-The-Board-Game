// Reviewed fan missions. Add one with: node tools/add-fan-mission.js "<share link>" --credit "Name"
// testNotes: what playtesters should check. playtests: a log of { date, version, players, result, notes }; 3 or more marks it Playtested.
window.SIEGE = window.SIEGE || {};
SIEGE.fanMissions = [
 {
  "id": "split-deposit",
  "version": "1.0",
  "added": "2026-11-29",
  "designNote": "Why this version: in the official Bank Bomb both bombs sit next to each other in the middle of the building, so all five defenders can cover both from the same few rooms, and attackers have to break in through three narrow perimeter bands. This mission keeps the bands but moves the bombs to opposite corners, each near one band. The defenders have to split, and the attackers can pick the weaker side. The two sites play differently on purpose: the Gold Vault is a small fortress with one guaranteed way in (the pre-set breach), while the Vault Lobby is easy to reach but has too many doors to lock down. Nothing else changes, so results can be compared with the official mission.",
  "testNotes": [
   "Who won, and which bomb was disarmed (or which one nearly was)?",
   "How did the defenders split between the two sites (for example 3 and 2, or 4 and 1)? Did one site get abandoned?",
   "Gold Vault: did the pre-set breach make it too easy? Check the wall between the Servers and the Gold Vault can take a breach on your board.",
   "Vault Lobby: could the defenders hold it at all, or did it fall every time?",
   "In which round did the attackers first reach a bomb? Before round 3 suggests the sites are too close to the entry bands.",
   "Compared with the official Bank Bomb, did this feel fairer, or did it swing too far towards the attackers?",
   "Which operators stood out, on either side?",
   "Was anything on the mission sheet unclear?"
  ],
  "changes": [],
  "playtests": [],
  "mission": {
   "title": "Split Deposit",
   "author": "Field guide team",
   "map": "bank",
   "mode": "bomb",
   "rounds": 5,
   "squad": 5,
   "briefing": "The bank moved its most sensitive deposits out of the main vault overnight. Two linked devices are now primed at opposite corners of the building: one sealed inside the gold vault, one out in the open vault lobby. The defenders cannot cover both corners at full strength. Find the weak side and disarm one.",
   "rules": "Bomb sites: Bomb A goes in the Gold Vault and Bomb B in the Vault Lobby, in place of the bomb rooms in the mission book. There are no alternate bomb rooms, so do not use Forward Planning.\nPre-set breach: before the defender sets up, place the single breach on the wall between the Servers and the Gold Vault. The defender cannot move or remove it. This replaces the breach in the mission book.\nAttackers enter from the perimeter spaces highlighted for Bank Bomb (Map Pack 1, p. 6). Everything else follows the standard Bomb rules.",
   "squads": {
    "attackers": "",
    "defenders": ""
   },
   "modules": [],
   "components": {
    "Single door barricade": 4,
    "Single window barricade": 5,
    "Double door barricade": 2,
    "Barbed wire token": 3,
    "Fortified entryway token": 2,
    "Camera": 5,
    "Primed bomb miniature": 2,
    "Single breach": 1
   },
   "markers": [
    {
     "t": "bomb",
     "x": 737,
     "y": 228,
     "room": "Gold Vault",
     "txt": "Small, walled site. The pre-set breach is the guaranteed way in."
    },
    {
     "t": "bomb",
     "x": 360,
     "y": 585,
     "room": "Vault Lobby",
     "txt": "Big, open site with many doors. Easy to reach, hard to hold."
    },
    {
     "t": "note",
     "x": 815,
     "y": 233,
     "txt": "Pre-set breach: the wall between the Servers and the Gold Vault starts breached."
    },
    {
     "t": "entry",
     "x": 40,
     "y": 300,
     "txt": "West perimeter band (as in the mission book)."
    },
    {
     "t": "entry",
     "x": 880,
     "y": 70,
     "txt": "North-east perimeter band, closest to Bomb A."
    },
    {
     "t": "entry",
     "x": 285,
     "y": 860,
     "txt": "South perimeter band, closest to Bomb B."
    }
   ]
  }
 }
];
