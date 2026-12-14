import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { decryptInstagramToken, encryptInstagramToken, InstagramApiError, InstagramConfigurationError, instagramGraphGet, isRecord, refreshInstagramToken } from "@/lib/instagram";

type RecordValue=Record<string,unknown>;
const numeric=(v:unknown):number|null=>typeof v==="number"&&Number.isFinite(v)?v:typeof v==="string"&&v.trim()&&Number.isFinite(Number(v))?Number(v):null;
const str=(v:unknown):string|null=>typeof v==="string"?v:null;
function points(payload:RecordValue){if(!Array.isArray(payload.data))return[];const metric=payload.data.find(isRecord);if(!metric||!Array.isArray(metric.values))return[];return metric.values.flatMap(item=>{if(!isRecord(item))return[];const value=numeric(item.value);return value===null?[]:[{date:typeof item.end_time==="string"?item.end_time.slice(0,10):"",value}];});}
function values(payload:RecordValue){const map=new Map<string,number>();if(Array.isArray(payload.data))for(const item of payload.data){if(!isRecord(item)||typeof item.name!=="string")continue;const first=Array.isArray(item.values)?item.values.find(isRecord):null;if(first){const n=numeric(first.value);if(n!==null)map.set(item.name,n);}}return map;}
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers:{"Cache-Control":"private, no-store"}});}
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await getCurrentUser();if(!user)return error("Unauthorized.",401);if(user.role!=="BRAND")return error("Brand account required.",403);
 const {id}=await params;
 const profile=await prisma.creatorProfile.findFirst({where:{id,isPublic:true,shareInstagramAnalyticsWithBrands:true},select:{id:true,socialAccounts:{where:{platform:"INSTAGRAM"},select:{id:true,handle:true,followers:true,source:true,instagramUserId:true,instagramAccessTokenEncrypted:true,instagramAccessTokenExpiresAt:true}}}});
 const account=profile?.socialAccounts[0];if(!account||account.source!=="INSTAGRAM_OAUTH"||!account.instagramUserId||!account.instagramAccessTokenEncrypted||!account.instagramAccessTokenExpiresAt)return NextResponse.json({connected:false},{headers:{"Cache-Control":"private, no-store"}});
 try{
  if(account.instagramAccessTokenExpiresAt.getTime()<=Date.now())return error("Creator Instagram authorization has expired.",409);
  let token=decryptInstagramToken(account.instagramAccessTokenEncrypted),expires=account.instagramAccessTokenExpiresAt;
  if(expires.getTime()-Date.now()<=7*24*60*60*1000){const refreshed=await refreshInstagramToken(token);token=refreshed.accessToken;expires=refreshed.expiresAt;await prisma.socialAccount.update({where:{id:account.id},data:{instagramAccessTokenEncrypted:encryptInstagramToken(token),instagramAccessTokenExpiresAt:expires}});}
  const instagram=await instagramGraphGet("me",token,{fields:"username,followers_count,follows_count,media_count,account_type"});
  const now=Math.floor(Date.now()/1000),since=String(now-30*86400),until=String(now);
  const metricNames=["reach","profile_views","accounts_engaged","total_interactions"];
  const metricPairs=await Promise.all(metricNames.map(async metric=>{try{return[metric,await instagramGraphGet(encodeURIComponent(account.instagramUserId!)+"/insights",token,{metric,period:"day",since,until})] as const;}catch(e){if(e instanceof InstagramApiError&&e.code===190)throw e;return[metric,null] as const;}}));
  const insights:Record<string,{date:string;value:number}[]>={},unavailableMetrics:string[]=[];
  for(const [name,payload] of metricPairs){if(!payload){unavailableMetrics.push(name);continue;}insights[name]=points(payload);}
  const mediaPayload=await instagramGraphGet("me/media",token,{fields:"id,caption,media_type,media_url,permalink,timestamp,thumbnail_url,like_count,comments_count",limit:"12"});
  const items=Array.isArray(mediaPayload.data)?mediaPayload.data.filter(isRecord):[];
  const media=await Promise.all(items.map(async item=>{const id=str(item.id);if(!id)return null;let insight=new Map<string,number>();try{insight=values(await instagramGraphGet(encodeURIComponent(id)+"/insights",token,{metric:"reach,saved,shares,total_interactions"}));}catch(e){if(e instanceof InstagramApiError&&e.code===190)throw e;}return{id,caption:str(item.caption),mediaType:str(item.media_type)??"MEDIA",mediaUrl:str(item.media_url),permalink:str(item.permalink),timestamp:str(item.timestamp),thumbnailUrl:str(item.thumbnail_url),likes:numeric(item.like_count),comments:numeric(item.comments_count),reach:insight.get("reach")??null,saves:insight.get("saved")??null,shares:insight.get("shares")??null,totalInteractions:insight.get("total_interactions")??null,insightsAvailable:insight.size>0};}));
  return NextResponse.json({connected:true,profile:{username:str(instagram.username)??account.handle,profileUrl:"https://www.instagram.com/"+encodeURIComponent(str(instagram.username)??account.handle)+"/",followers:numeric(instagram.followers_count)??account.followers,follows:numeric(instagram.follows_count),mediaCount:numeric(instagram.media_count),accountType:str(instagram.account_type)},insights,unavailableMetrics,media:media.filter(Boolean),fetchedAt:new Date().toISOString()},{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){if(e instanceof InstagramApiError&&e.code===190)return error("Creator Instagram authorization has expired.",409);if(e instanceof InstagramConfigurationError)return error("Instagram integration is not configured correctly.",503);return error("Instagram insights could not be loaded right now.",502);}
}
