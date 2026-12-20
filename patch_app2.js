const fs = require('fs');
let f = fs.readFileSync('app.js', 'utf8');

// Find exact position and replace
const searchStr = '      const isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      if (!isApproved) {';
const idx = f.indexOf(searchStr);
if (idx === -1) {
  // Try with right single quote
  const searchStr2 = "      const isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      if (!isApproved) {";
  console.log('Search failed. First 300 chars around position:');
  const idx2 = f.indexOf('const isApproved');
  console.log(JSON.stringify(f.substring(idx2 - 6, idx2 + 220)));
  process.exit(1);
}

// Replace just the const isApproved line
const oldBlock = '      const isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      if (!isApproved) {';
const newBlock = "      let isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      // Auto-approve fj-eligible accounts: verified email whose local part ends in 'fj' (case-insensitive).\n      // The Firestore rule enforces this same constraint server-side -- the frontend cannot bypass it.\n      if (!isApproved && user.emailVerified && profile.exists() && !profile.data().approved) {\n        const localPart = (user.email || '').split('@')[0].toLowerCase();\n        if (localPart.endsWith('fj')) {\n          try { await updateDoc(doc(db, 'users', user.uid), { approved: true }); isApproved = true; } catch (_) {}\n        }\n      }\n      if (!isApproved) {";

f = f.substring(0, idx) + newBlock + f.substring(idx + oldBlock.length);
fs.writeFileSync('app.js', f);
console.log('Patched successfully at index', idx);
