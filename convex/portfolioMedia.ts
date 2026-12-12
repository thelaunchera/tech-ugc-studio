import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

async function owner(ctx:any){
 const identity=await ctx.auth.getUserIdentity();
 const allowed=process.env.UGC_OWNER_TOKEN_IDENTIFIER;
 if(!identity||!allowed||identity.tokenIdentifier!==allowed)throw new Error("Unauthorized");
 return identity.tokenIdentifier;
}
const permitted=new Set(["image/jpeg","image/png","image/webp","image/heic","image/heif","video/mp4","video/quicktime"]);
export const beginUpload=mutation({args:{},handler:async(ctx)=>{
 const id=await owner(ctx);
 const grant=await ctx.db.insert("portfolioUploadGrants",{owner:id,expiresAt:Date.now()+15*60*1000,used:false});
 return {grant,uploadUrl:await ctx.storage.generateUploadUrl()};
}});
export const register=mutation({args:{grant:v.id("portfolioUploadGrants"),storageId:v.id("_storage"),name:v.string()},handler:async(ctx,args)=>{
 const id=await owner(ctx);
 const grant=await ctx.db.get(args.grant);
 if(!grant||grant.owner!==id||grant.used||grant.expiresAt<Date.now())throw new Error("Invalid upload grant");
 const existing=await ctx.db.query("portfolioMedia").withIndex("by_storage",q=>q.eq("storageId",args.storageId)).unique();
 if(existing)throw new Error("Already registered");
 const metadata=await ctx.db.system.get(args.storageId);
 if(!metadata||!permitted.has(metadata.contentType||"")||metadata.size<=0||metadata.size>100*1024*1024||metadata._creationTime<grant._creationTime)throw new Error("Invalid media");
 if(!args.name.trim()||args.name.length>180)throw new Error("Invalid filename");
 await ctx.db.patch(args.grant,{used:true});
 return await ctx.db.insert("portfolioMedia",{owner:id,storageId:args.storageId,name:args.name,mime:metadata.contentType!,size:metadata.size,createdAt:Date.now()});
}});
export const list=query({args:{},handler:async(ctx)=>{
 const id=await owner(ctx);
 return await ctx.db.query("portfolioMedia").withIndex("by_owner",q=>q.eq("owner",id)).order("desc").take(200);
}});
