import {independentShopTestHttp} from '../../../server/independent-shop-test-http.mjs';
export const onRequest=context=>independentShopTestHttp(context);
