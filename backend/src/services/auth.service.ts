import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError,notFound } from '../utils/app-error.js';
import { code,hashToken,randomToken } from '../utils/security.js';
import { userRepository } from '../repositories/user.repository.js';
import { auditService } from './audit.service.js';

const publicUser=(u:any)=>({id:u.id,email:u.email,fullName:u.fullName,phone:u.phone,role:u.role,status:u.status,resident:u.resident});
const access=(u:{id:number;role:string})=>jwt.sign({role:u.role,type:'access'},env.JWT_ACCESS_SECRET,{subject:String(u.id),expiresIn:env.ACCESS_TOKEN_EXPIRES_IN as jwt.SignOptions['expiresIn']});
const issueRefresh=async(userId:number)=>{const raw=randomToken();await prisma.refreshToken.create({data:{userId,tokenHash:hashToken(raw),expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_EXPIRES_DAYS*86400000)}});return raw;};
export const authService={
  async register(input:any){
    if(input.apartmentId)throw new AppError(403,'APARTMENT_REQUIRES_VERIFICATION','Liên hệ quản lý để xác minh và liên kết căn hộ');
    if(await userRepository.byEmail(input.email))throw new AppError(409,'EMAIL_EXISTS','Email đã được sử dụng');
    if(input.phone&&await prisma.user.findUnique({where:{phone:input.phone}}))throw new AppError(409,'PHONE_EXISTS','Số điện thoại đã được sử dụng');
    if(input.identityNumber&&await prisma.resident.findUnique({where:{identityNumber:input.identityNumber}}))throw new AppError(409,'IDENTITY_EXISTS','Số CCCD/CMND đã được sử dụng');
    const passwordHash=await bcrypt.hash(input.password,12);
    const user=await prisma.user.create({data:{email:input.email.toLowerCase(),passwordHash,fullName:input.fullName,phone:input.phone,role:'RESIDENT',resident:{create:{residentCode:code('CD'),apartmentId:input.apartmentId,identityNumber:input.identityNumber}}},include:{resident:true}});
    return publicUser(user);
  },
  async login(input:any){const user=await userRepository.byEmail(input.email);if(!user||!await bcrypt.compare(input.password,user.passwordHash))throw new AppError(401,'INVALID_CREDENTIALS','Email hoặc mật khẩu không đúng');if(user.status==='LOCKED')throw new AppError(423,'ACCOUNT_LOCKED','Tài khoản đã bị khóa');if(user.role==='RESIDENT'&&(!user.resident||user.resident.status!=='ACTIVE'))throw new AppError(403,'RESIDENT_INACTIVE','Hồ sơ cư dân chưa hoạt động');if(user.status!=='ACTIVE')throw new AppError(403,'ACCOUNT_INACTIVE','Tài khoản đã ngừng hoạt động');return{user:publicUser(user),accessToken:access(user),refreshToken:await issueRefresh(user.id)};},
  async refresh(raw:string){const tokenHash=hashToken(raw),now=new Date();const row=await prisma.refreshToken.findUnique({where:{tokenHash},include:{user:{include:{resident:true}}}});if(!row||row.revokedAt||row.expiresAt<=now||row.user.status!=='ACTIVE'||(row.user.role==='RESIDENT'&&(!row.user.resident||row.user.resident.status!=='ACTIVE')))throw new AppError(401,'INVALID_REFRESH_TOKEN','Refresh token không hợp lệ, đã hết hạn hoặc đã bị thu hồi');const next=randomToken(),nextHash=hashToken(next);await prisma.$transaction(async tx=>{const claimed=await tx.refreshToken.updateMany({where:{id:row.id,revokedAt:null,expiresAt:{gt:now}},data:{revokedAt:now,replacedByHash:nextHash}});if(claimed.count!==1)throw new AppError(401,'REFRESH_TOKEN_REUSED','Refresh token đã được sử dụng hoặc thu hồi');await tx.refreshToken.create({data:{userId:row.userId,tokenHash:nextHash,expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_EXPIRES_DAYS*86400000)}});});return{accessToken:access(row.user),refreshToken:next};},
  async logout(raw:string){await prisma.refreshToken.updateMany({where:{tokenHash:hashToken(raw),revokedAt:null},data:{revokedAt:new Date()}});},
  async me(id:number){const user=await userRepository.byId(id);if(!user)throw notFound('Tài khoản');return publicUser(user);},
  async updateProfile(actor:{userId:number;role:'RESIDENT'|'GUARD'|'MANAGER'|'ADMIN'},input:{fullName?:string;phone?:string|null}){
    const current=await prisma.user.findUnique({where:{id:actor.userId}});
    if(!current)throw notFound('Tài khoản');
    if(input.phone){
      const dup=await prisma.user.findUnique({where:{phone:input.phone}});
      if(dup&&dup.id!==actor.userId)throw new AppError(409,'PHONE_EXISTS','Số điện thoại đã được sử dụng');
    }
    const updated=await prisma.$transaction(async tx=>{
      const user=await tx.user.update({
        where:{id:actor.userId},
        data:{
          ...(input.fullName!==undefined&&{fullName:input.fullName}),
          ...(input.phone!==undefined&&{phone:input.phone}),
        },
        include:{resident:{include:{apartment:true}}}
      });
      await auditService.record(actor,{
        action:'USER_UPDATE_PROFILE',
        entity:'User',
        entityId:actor.userId,
        metadata:{
          fullNameChanged:input.fullName!==undefined&&input.fullName!==current.fullName,
          phoneChanged:input.phone!==undefined&&input.phone!==current.phone
        }
      },tx);
      return user;
    });
    return publicUser(updated);
  },
  async sessions(userId:number){
    const now=new Date();
    const sessions=await prisma.refreshToken.findMany({
      where:{userId,revokedAt:null,expiresAt:{gt:now}},
      select:{id:true,createdAt:true,expiresAt:true},
      orderBy:{createdAt:'desc'}
    });
    return {activeCount:sessions.length,sessions};
  },
  async logoutAll(actor:{userId:number;role:'RESIDENT'|'GUARD'|'MANAGER'|'ADMIN'}){
    const now=new Date();
    const revokedSessions=await prisma.$transaction(async tx=>{
      const revoked=await tx.refreshToken.updateMany({where:{userId:actor.userId,revokedAt:null},data:{revokedAt:now}});
      await auditService.record(actor,{action:'USER_LOGOUT_ALL',entity:'User',entityId:actor.userId,metadata:{revokedSessions:revoked.count}},tx);
      return revoked.count;
    });
    return {revokedSessions};
  },
  async changePassword(actor:{userId:number;role:'RESIDENT'|'GUARD'|'MANAGER'|'ADMIN'},input:{currentPassword:string;newPassword:string}){
    const user=await prisma.user.findUnique({where:{id:actor.userId}});
    if(!user)throw notFound('Tài khoản');
    if(!await bcrypt.compare(input.currentPassword,user.passwordHash))throw new AppError(400,'INVALID_CURRENT_PASSWORD','Mật khẩu hiện tại không đúng');
    if(input.currentPassword===input.newPassword||await bcrypt.compare(input.newPassword,user.passwordHash))throw new AppError(400,'SAME_PASSWORD','Mật khẩu mới phải khác mật khẩu hiện tại');
    const passwordHash=await bcrypt.hash(input.newPassword,12),now=new Date();
    const revokedSessions=await prisma.$transaction(async tx=>{
      await tx.user.update({where:{id:user.id},data:{passwordHash}});
      const revoked=await tx.refreshToken.updateMany({where:{userId:user.id,revokedAt:null},data:{revokedAt:now}});
      await auditService.record(actor,{action:'USER_CHANGE_PASSWORD',entity:'User',entityId:user.id,metadata:{revokedSessions:revoked.count}},tx);
      return revoked.count;
    });
    return {revokedSessions};
  }
};
