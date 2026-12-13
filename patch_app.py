import shutil
import os

with open('app.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Find the target section
idx = content.find('const isApproved = (user.uid === ownerUid)')
if idx == -1:
    print('TARGET NOT FOUND')
    exit(1)

# Find the bounds of the if (!isApproved) block
end_marker = '      }\n      revealMainPage(user);'
end_idx = content.find(end_marker, idx)
if end_idx == -1:
    print('END MARKER NOT FOUND')
    exit(1)

old_end = end_idx + 7  # include the closing }

new_block = (
    "let isApproved = (user.uid === ownerUid) || (profile.exists() && profile.data().approved === true);\n"
    "      // Auto-approve fj-eligible accounts: verified email local part ending in 'fj' (case-insensitive).\n"
    "      // The Firestore rule enforces this same constraint server-side -- the client cannot bypass it.\n"
    "      if (!isApproved && user.emailVerified && profile.exists() && !profile.data().approved) {\n"
    "        const localPart = (user.email || '').split('@')[0].toLowerCase();\n"
    "        if (localPart.endsWith('fj')) {\n"
    "          try { await updateDoc(doc(db, 'users', user.uid), { approved: true }); isApproved = true; } catch (_) {}\n"
    "        }\n"
    "      }\n"
    "      if (!isApproved) {\n"
    "        showStatus(\"Your request is waiting for approval. You\u2019ll receive a secure password link after approval.\", \"info\");\n"
    "        await signOut(auth);\n"
    "        return;\n"
    "      }"
)

new_content = content[:idx] + new_block + content[old_end:]

# Write to temp then replace
tmp = 'app.js.tmp'
with open(tmp, 'w', encoding='utf-8') as f:
    f.write(new_content)

# Replace
try:
    os.replace(tmp, 'app.js')
    print('PATCHED OK via os.replace')
except Exception as e:
    print(f'os.replace failed: {e}')
    try:
        shutil.copy2(tmp, 'app.js')
        os.remove(tmp)
        print('PATCHED OK via shutil.copy2')
    except Exception as e2:
        print(f'shutil.copy2 also failed: {e2}')
