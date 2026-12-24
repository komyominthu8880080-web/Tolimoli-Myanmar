import {googleShopHttp} from '../../../server/google-shop-test-http.mjs';
export const onRequest=context=>googleShopHttp(context);
