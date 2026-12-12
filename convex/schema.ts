import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({
 workspaces:defineTable({owner:v.string(),payload:v.string(),revision:v.number(),updatedAt:v.number()}).index("by_owner",["owner"]),
 portfolioMedia:defineTable({owner:v.string(),storageId:v.id("_storage"),name:v.string(),mime:v.string(),size:v.number(),createdAt:v.number()}).index("by_owner",["owner"]).index("by_storage",["storageId"]),
 portfolioUploadGrants:defineTable({owner:v.string(),expiresAt:v.number(),used:v.boolean()}).index("by_owner",["owner"])
});
