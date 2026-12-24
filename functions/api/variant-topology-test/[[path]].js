import {variantTopologyTestHttp} from '../../../server/variant-topology-test-http.mjs';
export const onRequest=context=>variantTopologyTestHttp(context);
