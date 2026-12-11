import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({workspaces:defineTable({owner:v.string(),payload:v.string(),revision:v.number(),updatedAt:v.number()}).index("by_owner",["owner"])});