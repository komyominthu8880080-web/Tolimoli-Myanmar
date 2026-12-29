// The production database binding is fixed to the owner-approved Live D1.
// The standalone installer still requires a separate databaseId and digest.
// At the HTTP boundary supply the exact fixed ID if the duplicate deployment
// variable is omitted, so the free-plan variable limit is respected. This
// changes neither the core plan nor any SQL, schema, expiry or role check.
export const REVIEWED_LIVE_COMMUNITY_DATABASE_ID='60e757dd-9344-4213-9367-8bb97be0823a';
export function communityInstallRuntimeEnv(env){
 if(env.BUSINESS_COMMUNITY_INSTALL_DB_ID!==undefined||env.BUSINESS_COMMUNITY_INSTALL_READY!=='1')return env;
 const p=(()=>{try{return JSON.parse(env.BUSINESS_COMMUNITY_INSTALL_PACKET??'null')}catch{return null}})();
 if(p?.databaseId!==REVIEWED_LIVE_COMMUNITY_DATABASE_ID)return env;
 return Object.assign(Object.create(env),{BUSINESS_COMMUNITY_INSTALL_DB_ID:REVIEWED_LIVE_COMMUNITY_DATABASE_ID});
}
