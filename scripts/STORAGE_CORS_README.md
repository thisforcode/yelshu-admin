# Fix Firebase Storage CORS (upload from localhost)

Uploads to Firebase Storage from the browser (e.g. tenant logo) can be blocked by CORS if the bucket has no CORS config. The error looks like:

```
Access to XMLHttpRequest at 'https://firebasestorage.googleapis.com/...' from origin 'http://localhost:3000' 
has been blocked by CORS policy
```

## Fix: set CORS on your Storage bucket

1. **Install Google Cloud SDK** (if needed): https://cloud.google.com/sdk/docs/install  
   Then run `gcloud auth login` and set your project:  
   `gcloud config set project YOUR_PROJECT_ID`

2. **Get your Storage bucket name**  
   It’s the value of `REACT_APP_FIREBASE_STORAGE_BUCKET` in your `.env` (e.g. `yelshu.firebasestorage.app`).

3. **Apply CORS from the project root**:

   ```bash
   # From repo root (e.g. e:\workspace\yelshu-admin)
   gcloud storage buckets update gs://YOUR_STORAGE_BUCKET_NAME --cors-file=storage-cors.json
   ```

   Example if bucket is `yelshu.firebasestorage.app`:

   ```bash
   gcloud storage buckets update gs://yelshu.firebasestorage.app --cors-file=storage-cors.json
   ```

4. **If you use a production origin**, add it to `storage-cors.json` in the `"origin"` array, then run the same `gcloud storage buckets update` command again.

You need permission to update the bucket (e.g. **Storage Admin** or **Owner** on the project).
