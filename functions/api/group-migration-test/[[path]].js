import {groupMigrationTestHttp} from '../../../server/group-migration-test-http.mjs';
export const onRequest=context=>groupMigrationTestHttp(context);
