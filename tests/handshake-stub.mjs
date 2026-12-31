// What Main Service gets of the user when a connection begins. Socket.IO reads both anew for each one: query is part of the address, auth is sent after it.
export function readHandshake({ query, auth }) {
  const handshake = { query, auth };
  if (typeof auth === 'function') auth((data) => void (handshake.auth = data));
  return handshake;
}
