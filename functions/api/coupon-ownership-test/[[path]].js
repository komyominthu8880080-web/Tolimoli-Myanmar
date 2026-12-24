import {couponOwnershipTestHttp} from '../../../server/coupon-ownership-test-http.mjs';
export const onRequest = context => couponOwnershipTestHttp(context);
