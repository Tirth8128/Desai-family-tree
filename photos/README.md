# Photos

Drop family photos here, named after the person's id in the register.

    photos/tirth.jpg

Then set it on that person in `family-register.json`:

    "photo": "photos/tirth.jpg"

Square crops look best. Keep each file under 300 KB so the page stays quick on phones.

After adding a photo, re-lock the register with `encrypt.html` — the filename lives
inside the encrypted blob, so the site won't see it until you do.
