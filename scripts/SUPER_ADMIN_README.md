# Super Admin Setup Guide

## Overview
The super admin functionality allows authorized users to:
- View all tenants in the system
- Access each tenant's events and users
- Monitor system-wide statistics
- Search across all tenants

## Adding a Super Admin

Super admins are added only via the CLI script (no in-app setup). This keeps the app secure and avoids client-side writes to the `superAdmins` collection.

### Prerequisite: Firebase service account key

1. Open [Firebase Console](https://console.firebase.google.com) > your project > **Project settings** (gear) > **Service accounts**.
2. Click **Generate new private key** and download the JSON file.
3. Either:
   - Save it as `serviceAccountKey.json` in the project root, or
   - Save it as **scripts/serviceAccountKey.json** (recommended: keeps the key next to the CLI script), or
   - Set the environment variable `GOOGLE_APPLICATION_CREDENTIALS` to the full path of the JSON file.

**Important:** Do not commit the key file. It is listed in `.gitignore`.

### Command

From the project root:

```bash
npm run add-super-admin -- email@example.com
```

Replace `email@example.com` with the user's email. That user must already exist in Firebase Authentication (they need to be able to sign in).

### After adding

1. Have the user **logout** (if already signed in) and **login again** with that email.
2. They will be redirected to `/super-admin` automatically.

## Using Super Admin Features

### Accessing Super Admin Mode
- Login with a super admin account
- You'll be automatically redirected to `/super-admin`
- Regular tenants will go to `/dashboard` as usual

### Super Admin Dashboard Features
1. **System Statistics**: Overview of total tenants, events, users
2. **Tenant List**: All tenants with their activity status
3. **Search**: Find tenants by name, email, or recent event names
4. **Tenant Details**: Click any tenant to view detailed information

### Tenant Detail View
- View tenant information
- Browse all events for that tenant
- See all users across all events
- Statistics for the specific tenant

## URL Structure
- `/super-admin` - Main super admin dashboard
- `/super-admin/tenant/:tenantId` - Detailed tenant view
- `/super-admin/tenant/:tenantId/event/:eventId` - Specific event view (future)

## Data Structure

### Super Admin Collection
```
superAdmins/{email}
├── email: string
├── role: "super-admin"
├── active: boolean
├── createdAt: timestamp
└── addedBy: string
```

### Enhanced Tenant Context
The app now includes:
- `isSuperAdmin`: boolean flag
- `roleLoading`: loading state for role check
- Enhanced authentication flow

## Security Notes
- Super admin status is checked on every authentication
- Access is restricted by Firebase Auth + Firestore rules
- Regular tenants cannot access super admin routes
- Super admins can still access regular tenant features

## Development
- Super admins are added only via the CLI script: `npm run add-super-admin -- email@example.com`
- The in-app Super Admin Setup UI has been removed.