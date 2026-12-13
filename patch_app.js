const fs = require('fs');
let f = fs.readFileSync('app.js', 'utf8');

// Patch 1: auto-approve fj-suffix emails in onAuthStateChanged
const target1 = "      const isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      if (!isApproved) {\n        showStatus(\"Your request is waiting for approval. You'll receive a secure password link after approval.\", \"info\");\n        await signOut(auth);\n        return;\n      }";
const replacement1 = "      let isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n      // Auto-approve fj-eligible accounts: verified email whose local part ends in 'fj'.\n      // The Firestore rule enforces this same constraint server-side.\n      if (!isApproved && user.emailVerified && profile.exists() && !profile.data().approved) {\n        const localPart = (user.email || '').split('@')[0].toLowerCase();\n        if (localPart.endsWith('fj')) {\n          try { await updateDoc(doc(db, 'users', user.uid), { approved: true }); isApproved = true; } catch (_) {}\n        }\n      }\n      if (!isApproved) {\n        showStatus(\"Your request is waiting for approval. You'll receive a secure password link after approval.\", \"info\");\n        await signOut(auth);\n        return;\n      }";

if (!f.includes(target1)) { console.error('PATCH1 TARGET NOT FOUND'); process.exit(1); }
f = f.replace(target1, replacement1);

fs.writeFileSync('app.js', f);
console.log('app.js patched successfully');
