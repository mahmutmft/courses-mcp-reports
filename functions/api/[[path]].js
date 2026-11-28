import { handleApi } from '../../server/worker.mjs';
export const onRequest = ({ request, env }) => handleApi(request, env);
