// Runs before `npm run dev` and `npm start`. Plain JavaScript, so an old Node can still read it.
const [major, minor] = process.versions.node.split('.').map(Number);

if (major < 22 || (major === 22 && minor < 18)) {
  console.error(
    `\nThis project needs Node 22.18 or newer, and you are running ${process.versions.node}.` +
      '\nInstall the current LTS from https://nodejs.org, or run `docker compose up` instead.\n',
  );
  process.exit(1);
}
