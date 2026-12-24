This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Set `DATABASE_URL` in `.env` to the development MySQL database. For an existing
database upgrading to task epics, document folders and ideas, apply
[`prisma/add-epics-folders-ideas.sql`](prisma/add-epics-folders-ideas.sql) once
before starting the updated app. Existing tasks receive a unique numeric
reference and keep their original IDs. Existing documents stay at the root.

```bash
npx prisma db execute --file prisma/add-epics-folders-ideas.sql --schema prisma/schema.prisma
```

If the database already has the original team-based Epic table, start here.
Run the following migration once after the original epic schema is installed.
It assigns existing team epics to the current members of each team and
unassigned epics to their creators. Task links and task teams stay intact.

```bash
npx prisma db execute --file prisma/add-epic-assignees.sql --schema prisma/schema.prisma
npx prisma generate
```

For a new empty development database, use `npx prisma db push` to create
the entire schema and skip both upgrade scripts.

Then run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
