'use strict';
const clientId=process.env.REBACK_MS_CLIENT_ID||'';
if(clientId&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(clientId))throw Error('Invalid public application ID');
module.exports={clientId};
