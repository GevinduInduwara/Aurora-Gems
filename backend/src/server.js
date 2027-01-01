import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';
import { expireUnpaidCardOrders } from './services/orders.js';

await mongoose.connect(config.mongoUri);
console.log(`MongoDB connected: ${mongoose.connection.name} on ${mongoose.connection.host}`);
const server = app.listen(config.port, (err) => {
  if (err) throw err;
  console.log(`Aurora API running on http://localhost:${config.port}`);
});

const sweep = () => expireUnpaidCardOrders().catch((err) => console.error('Order sweep failed:', err.message));
sweep();
const timer = setInterval(sweep, 5 * 60_000);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    clearInterval(timer);
    server.close(() => mongoose.disconnect().then(() => process.exit(0)));
    server.closeIdleConnections();
  });
}
