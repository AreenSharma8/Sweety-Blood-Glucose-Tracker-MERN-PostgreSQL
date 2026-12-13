const config = require('./config');
const createApp = require('./app');

const app = createApp();

app.listen(config.port, () => {
  console.log(`Sweety API listening on http://localhost:${config.port}`);
});
