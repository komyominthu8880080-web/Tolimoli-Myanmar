import {groupAtomicInstallTestHttp} from '../../../server/group-atomic-install-test-http.mjs';
export const onRequest=context=>groupAtomicInstallTestHttp(context);
