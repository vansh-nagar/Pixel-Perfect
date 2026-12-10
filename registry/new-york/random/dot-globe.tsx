/**
 * A dotted WebGL globe: land drawn as thousands of tiny instanced tiles over a faint graticule, slowly turning while city pins pop in as they rotate into view. Drag to spin.
 */
"use client";

import { AppWindow, Earth, Server, ShieldPlus, User, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import { cn } from "@/lib/utils";

// Natural Earth 1:50m land (public domain), rasterised to a 720×360 equirectangular
// mask. One row per ".", each row is alternating water/land run lengths, two
// base64 characters per run.
const LAND = "LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.ESABADADACAZGc.DGABACAFACARACAGAkAFADAnGU.C8AFADApAMADACABAEAFAEACABAmGb.CxA2AHAFABBDACAFAJAGCPACDy.CsAEAGAGACANABAZAJBOACARCIAFBKACCo.CqAIAFADABAMAEAUAGBmB6ACABABABAFAGAGAEAFACADA5AKCk.CoAOABACACAFACAaAGBfABAFBHABABACADABACADArAEAGAEACABABACABACBDAKCm.CoASACAIACAPABADANBaACACA5AHABABACAEACACACALCDACACAMCg.CVAFAVAPABASAUBdA8ABABAHABAGAIACCNAJAFADCa.CZAHADADAHAMABAZAJBiA_ABACATCeAJCW.CdAEADAFAHADABABABABACAYAGBmAEABBAABAEAHAEADCaAHAGABCT.CDABACAGAPADAKAFALAEABAPAPBmADABBDAFAGAHE2.B5AIAUACAcABAGAKABACAXBjABABBCAGCPABAYAICV.B3AJADACAIACAXAIAFAZARBeABABBLACBiAGBAAMBUABA9.BzAHAGAEABABAGAEAJACABACABAGAJAIAQACAWAJABABACBUADABCfACACAKA3ADAFAaABABCF.B6ACACALAFAHAGAJAMAGAKAGAsBPCcAMA4AoABACArABADAGABAHBH.B9AXACADAHAEAEAFACAaArBLABABABACCWAIA3AyAvALABAEACAFABABA9.CEAHAfADADARABAGAuBIABACCXAIA0ABABAyA1ACBR.BvAJADACB6BJCWAHA4AvAEACA3ABBO.BwAQAUACAIAIAEAJAGAFAIABAxA9ABAJCVAHA2ABABADABAqACACABACACABA3AEBK.BvAQACADAMABADADAIAFAFAIAFAGACAIABAIAqA6ACAECaAFAcADASALABAnAEAVAKAKAcACBJ.BuANABAHACAEADACACAFAGACACAHADADACACAFAGACAKAxACABA4ABAICVAGAbAHAFABAHABACBBABAfAYACBM.BtAMADATABAGAIAJADACAIAHADAIACAEABAFAnA_ACACCVAGAaAIAFABAFAEAEBcABACATAKACAIA-.BvAIADAWABAGAKAFADADAIAIABAVACABAkAEABA-CTAIAaAIACAEABALACABABBcAGABANALACAGA-.AFLJAC.AoABABANBFAcAPAIAHAkABADAdADADAvABAEADAFBZABACACABABABACABACAyAGAUAKADASABCYAp.AlAbApABAXAFABAWAKAKAKAPABASACABAbACABA0ACADBdACABADABALA3ACAPALADARABCaAo.AiArATADABAHADABADADAJAdABACAFACAEAGAOADAHACAFASABABAYAGABABABA2BUACABATABACABADA1AGAJALACCtAQADACAMAH.AhAyAFAHABAaAKAOABAJAHAFADABABAFADABAHAIAFABACABADASAfA0BUAjABABAaADAVAJAGAJADC9AFARAB.ACGJAoAfACAIADACANAEAIADAFABCnABAl.AFGDAuAKAEAJAGABABABAkADAGABDM.AJF9AzAHADAHAwAEDS.AKF9AzAGADAFAwAEDU.AKACAFFyAnACAOAHAxACADADDW.ABABASFuABABAoAGAGAEADABEQ.ABACAQFuAUAEAVALEX.ABAHAHFzARAIASALEY.ALADANAJACCTACAIAJAGABAQABABAbABADATAhABACARAzATAHAVADAFACEOABACABAEAC.AmCSADAKAJABAHAPAcAUABABAlANA0AVAGAYAEEZAD.AmCJABAEAGAGADAEAQAQAaAWAoAGA0ABABAWAFE3AD.ATAEAMCQAKABANACAMAHACAEAcAUBiAWAGE6AC.AeCRASADAWABACAFADABAdARBiAWAGE4ABAEAB.AdCRATABAGABADAGABADAJAFAhAOBHABAYAYAIEbACAYAI.AcCRAbABADAMAtAOBfAZAIEQAGAFACAUAM.AdAdACBwAhAMAuAMBfAYAJEOAHADAFARAP.AeABACAXABAGAEBoAiAQArABADAHBfAZAIENAIABAFARAR.AaADACAYACAJAFBkAiAQACABAGABAmACABACBTABAMAbACABAEAHAHD8AOAHACABAGABAT.AkASACAEASACABBZAjAQAIADCKABABAaATD8ANAFAh.AkAQAEACAYBYAiARAIAECJABABAJABAPAKDuAHABALAGAKAGAi.AkABAEABABACABAHAfADABBTABABAeARABACAEAHCJAIADAMANDtAjAGACABAg.AtAHACACAgACABBTAfAdBwABACAEAUAEAGAKALABAEDoAkAHAk.AtAEADADAhABACABABBSAfAeBxADAfAKAEABALDnAiAMAi.ArAEAEADAiACABABABBSAgAdBvAJAXACADAJADABAGADADDlAkAMAi.AqADAtACADBYAYAeBvAHAWAEAEAJAIDrAjAOAi.AnAEAvABACABABBZARACAEAeBwAGAVAGAEAGAKDqAkAPAh.AkAEA1ACACBaATAhBsABACAGAUAEAEABABACAODoAlANAk.AiACACABA2BkALAjABABBoABAEAHAUACABAFAEABAMDmAnANAk.AfADA8ABAFBgAFArBjAGAEAEAUADACACALACADDnAEABAjANALABAY.BkBfAGAqBhAJAEAGATAEACACAGDyADABABABAFABAaAIAo.AaABBDABAEBhAGAmACAFBdAIAGAGARALABD2ACAEAEABAaAIAo.AXABBHABAFABABBdAGAuBdAHADAKAKEQABACAaAIAo.BgABAEABABBdACABADAuBdAHAEALAGESABADAZAFAr.ALABBVABAHBbAHAuBaAIAEAMAGEVAbAEAr.AFACBhBfADAtBdADAHAMAGESACADAaADAs.BpBfABAqADACBqAJADETADADAaACAt.BnACACCHAEACBnAHAFEWADADAZABAv.BoB8AFABACAEAFACBmABACABAKEWADAEAWACAw.BqAEACByAGACAKACABABBxEYADAEBI.BsAEACBuAKACAIAFABADBoEcADACACABBH.BuADACBrACAHAMAJBlABADEbAEACBK.BvABADBqABAJALALBiEhAEABBL.BvADABBpABAJALAKACACBiEeAFABBL.BwB2ATABACACBmBRABDIAGACBK.BwB2ABABAGABAOABBmBOADAXAGCrAHADBJ.BxBlABAQACACACADB2A_ACAIAGAVAICqAIABBL.BwB6ADABABABB2AcABAhAGAEAGAUAKCpAYABA8.BwBjABAQAEAGB4AaADAgAHAHABAVAICrAJACALABA_.BwByADAFB8AbAFAcAJACAGATAICrALACAIABBB.BwBuAGADB-AUACAGAFAbAVAQAHCrALAEADABBF.BwBsAIACB_ASAGAFAGAZAWAQAHCpAMAHBG.BvBsB7AZAEACAIAHAGAWAZAOAIChABAEAOAIBF.BvBrB8AYAOABABAGAIAUAbAMAKCeADABANAIBI.BvBrB9AXALACAEAGAJASAbANAJCcATABAEACBJ.BwBrB7AYALACAGAHAHARAJAGAMAOAIABACCYAUABBP.BwBmCBAVAXAGAGATAFALAIAQALCWAXABBN.BwBmCBATAOADAKAGAEAJABABACADAFAnAHABACCFACAPAVADBN.BvBlCCATAQACALAEACABACAGABADAEAuAGCIADANAXAEBM.BwBkCCASAFACAKACANABAGAHAGAvAICEAEAEACAGAZAEBM.BwBfABABABABCCASASACANACAHAGAFAvAICDAFABAHAEAZAEBM.BxBeABACBfABAjATAgABAJAEAIAsAKB_AQAFAXAEBN.ByBcACACCEARAgACAKABACADAEAtAKCAAOAHAWADBO.B0BbABABBkABAgAQAbAFALABABADAHAtAKCCADABALAFAUAEBO.BzBcCHAOAXABAHADANADAJAuAHCCACAFAJAFASAFBO.B0BcCLAFACABALAEABALAHABAZAGACAGABABABAeAECJAJAHAOAIBP.B0BcCMABAMAUAmABAFADAECpAMAGAHABAFAJBP.B1BcCLABAKAXAyCoANAGANAKBO.B2BZCNADABABAEAZAZAEABABANACAECnAOAGAGANACABBP.B3BYCMAkAqACAFCmAPABAKAFABADACACBT.B5BTCPAhAzCqARABADADACAGBX.B8BOCPAlAxCqASABABABADAEACABBY.B9BMCOAnAwCrALABAGAFABABBe.B9BLB-ABAPAuAOADAZCsAPABACAEBg.B-BJCOAyAJAGAYCtASACBh.B_BHCPAyAJAKATCvAPAEBh.B_ADAEA_CPA1AHAPAFAFADCvB1.CAADADA_CPA4AEDLB1.CAADADAtABABACABAEAJCQEEABABB1.CBADADAjABABACAHAIABADAFCOB1AECPB0.CCAEACAiAIACABABAMAECNBWABADABAaAFCPB0.CDADACAhAaAEB9ABANBbABAbAFCNB1.CBABACACADAdAdAEB_ABAKBZABAeAGCLAQABBl.CCABABADAEAaAdAFCHBdAEAbAGCJB3.CDAFADAaAeAFCFBfAEAbAHCHB3.CGADADAZAfAECFBfAEAcAHADABABACB9ARABBn.CHACAEAYAfAECDBhAFAbAOB9AQABBo.CIABAEAZAfADCDBiAFAaACABAJABACB8B5.CIACAFAWAhABCDBkAEAbABABAIACAJADABABAGBqB5.CIADAFAVAmABB-BkAEAdAGAEAVBnAFACB0.CJADAFAUAnABB8BmAEAdAFAFAVBlAFACB1.CLACAFATCjBnAGAnAUBjAFADB1.CMABAGARCkBnAGApATBgAHADB1.CUAQAcAJAKABBzBpAGApAWAoABAwAKACB2.CVAPAbACADAHB8BqAFAqASAGABAlACArAOABB2.CVAQAdABAFAFB5BsAEApAUAFABAiAFAoCI.CWAPAPAGARAEB3BsAEAoAWAEABAdAKAfAFABCL.AvABBlARANAHASAEB3BrAFAmAYABAEAcALAcAHABCL.CVARANAGAUAHB0BqAGAkABABAcAbANAbCT.AwACBjASAMAGAcADABACBsBsAHAhAeAZARAZAHADCK.AwABBlASAKAHAdAIBpBsAHAiAeAYARAZAFAECL.CYAQAJAIAeAIBpBrAHAgAgAXATAXAGAECL.CaARABAMATAEAFAGABABACABADADBjBtAGAeAhAWAVAXAdAEBz.CdAbAuABBhBtAHAbAjAVAWAYAcADB0.CeAZCRBuAHAZAkATAYAZAbAEBz.ChAWCQBvAHAWAoASAYADABABABAUAaAEBz.CjAHABAMA1ACBZBvAIATAqAPAaAEADAVAZADB0.CmACAFAKABAICHBwAGATArAOAiAWAXADB1.CuASB4ABANBxAGASAtAMAkAWAWADB1.CvASCEB1AEANAxAMAkAWAYABB1.CwASCEB1ADAMAzALAkAWAXACACABBy.C0ANCGB1ABABABAIA2ALAkAWAWABABABABABABADBv.C2ACABAIAsABBYB3ABAFA6AMAkADACARAWACAEABBw.C5AICFB4ABACA9AKAZABALADACARAXABB1.C6AHAXACBtB4A_AKAlADAFANAYABADACABACBt.C7AGAWACBwB1APABAxAJAZABALADAGAMAaABAFABBt.C8AEAUAEADAEBpB3AKAFAyAIAlACAHAMAaACABABABACBt.C9AEAQAOAOABBdB1ADALAyAIAkADAHAKAcABABABBx.C8AFAQAHABALADAEACABBdCDAyAHAmABALAEAZABAHACBw.C9ABABADAPAHACATBgCBAzAFACABAkABAMADAYABAHABACABBv.DAADAFAEAEAIACAUBfCAA0AGABACAjADAKACAYABAJABAEABBs.DBAIACACACAfBgB_A0ADAEACAiAEAjABAOADBr.DEADAEAmBdB-A2ACAEADAiAEAtAHBr.DFADADAnBdB9A8ADAjACAsADABAFBr.DGABAFAnBdB7A9AEAjACAhABAJABADADABABBr.DNAnBdB5A-AEAkADAeACANADBt.DNAoBeAZAFBZA-ADAlAEAcADANADBt.DNAvBYAUAKBYBnAEAbAFANABBt.DNAyBWAMABAEANBWBdAEAHAFAZAIB5.DNAzBXAEAYBVBfAFAFAGAWAIB7.DNA0B5BOBgAFAEAGAVAIB8.DOA0B3ABABBMBiAFAEAFAJABAKAIB9.DNA1B6BKBkAFAEAEATAJB9.DMA2B6BJBiABADAFADAEAQANB8.DLA4B5BHBpAFADAEAOAOAUABBn.AtABCcA6B3BHBrAGADACALABACAOATABBo.DKA6B3BFBqABADAHANATAFABAGABAFACBn.DIA7B4BEBsABACAHANASAEAJAGACBn.DIA7ABABB2BDBxAGABABALARAUABBo.CxACAUA6ACAEB0BCBzAHALARAEABAPABAGABBh.CxABAVBAABACBwBCB0AHAMAQAEABAGABAHADAGAFADABBY.DGBAABAFBuBCBxABADAIALAOAFACABADARAGBc.DGA_ABAJBsBAB2AIACABAIANAGAFAFABAKABADAEAEACABACBT.DGBJBsA_B1ABACAIAKANAFAGAVABAHAGBR.DIBLBpA8B7AKACABAEANAFADABACAUABABADADALBN.DIBRBkA7B7AJAMACABAFAGADABADAHACADAEAEAFABAOASABA4.DGBVBjA6B8AIARACABABAGACABADAIABAHABAEABABAUBI.DGBWBjA4B-AHAbACACADAYAUANABABABA2.DFBYBjA2CBAFAbACACABAdASAMACA3.DGBbBfA2ABABCAAEAbACAEABAdARAKACA4.DGBcBeA2CFABA1ABACABAHARAEAGAGABAy.DGBcBfA2CFAEA0ABAIASAEACAJABAx.DIBaBfA2CEAGAEACAtABAJAQARABAw.DJBZBgA1CGAMA0ARAUABAt.DJBZBgA1CJABACAKAXABAJABANAMACAFASABADABAq.DKBYBhA0CPAJAPAEAZADACAHAFAEASACAs.DKBYBhA0CXABABABABADADAEAGAEAbAGAGAEAYABAm.DLBWBhA1CpADAiABAIAEACABAVABAl.DLBVBiA1CgACAGADAtAFAUACAm.DMBUBjA1CnABAyAEA6.DMBSBlA2ClABBNABAj.DNBRBmA1C1ABABABATACBK.DOBPBnA1AFABCtACADACARACBK.DOBOBnA2ARABCjABABAIABABAJADBK.DPBNBmA3ARABCiAMALADBJ.DPBLBnA4ARACCgAMALAEBJ.APABDABKBnA4APAECgANAKAEBJ.DQBKBnA4APAECYADAEANABABAJAEBJ.DQBKBmA6ANAFCWAGADAMAMAHBG.DSBIBmA5ANAHCVAGABAPALAIAqABAa.DTBHBmA5AMAGABABCUAYAKAIBF.DVBFBmA4AJALCTABABAaAIAIAtABAWAB.DXBDBmA3AKAKCSABABAeAFAJAtABAUABAC.DZBBBlA1AMALCRAiAEAKBE.A9ABCcBABlAzAOALCRAwA_ACAD.DbA-BnAyAOALCRAxBD.DbA-BoAwAPAKCRAyBD.DbA-BoAuASAJCRAzBC.DcA8BqArAUAJCPA2BB.DcA7BrArAUAIASABB6A7A_.DcA7BsArASAJCIBBAfABAEABAZ.DcA6BtArARAKAOABB4BCAgABAd.DcA6BuArAQAJCGBFAgACAb.DcA5BwAqAQAJCFBGAiABAa.DbA5BxAqAQAJCDBLA6.DbA0B2AqAQAICFBKA6.DbAyB4AqAQAICEBMA5.DbAvB7AqAQAICEBNA4.DbAuB8ApASAGCFBOABABA1.DbAtB-AlAWADCIBNABABA1.DbAsB_AjCjBOA2.DbAsB_AkCgABABBOA2.DaAtB_AkChBPA2.DaAtCAAjCiBOA2.DaAtCAAiCjBPA1.DaAtCBAhCkBOA1.DZAtCDAfClBOA1.DZAsCFAdCnBNA1.DZArCGAcCoBNA1.DZAoABACCHAbCoBMA2.DZAoCKAaCpBMA2.DZAoCLAYCrBLA2.DZAnCMAXCsAbAGAqA2.DZAnCNAVCtAYAMAmA3.DZAmCNAUCvATASAkA4.DZAmCNATCwARAVAGABAbA5.DYAlCQAPCyARAXAEABAcA5.DYAbABAJCRAGC6AJAgACACAbA6.DYAcADAECUABDAAFAiABADABABAZA6.DXAeGIAYAtACAM.DXAeGEACADAWAvACAL.DWAgGJAVAxABAK.DWAhGJAUAxABABABAI.DVAhGKAUAxADAI.DVAgGMASAzADACACAD.DVAfGPAGABAFA2AIAD.DVAcHUAHAE.DWAVHZAGAG.DVAXHZAFAG.DVAWHbADAH.DUAXGeABA8ADAH.DUASGjAIAvACABAFAI.DVABABAPGkAHAuAGAL.DUABABATGiAFAvAFAM.DUABABAQACABGiAFAuAFAN.DTACABAQGmACAuAFAP.AHABDOAPHVAIAO.DWAPHTAHAR.DTABABAQHSAHAS.DUAOHUAIAS.DVAMHVAHAT.DSACABAMHWAFAU.DSAQHu.DTARHs.DTABABAPHs.DSARHt.DSAQHu.DSAPERABABABDb.DRAPHw.DRABABAMHx.DSAMHy.DSABABAKHy.DUAKASAEHc.DSABABAJABABARABHf.DVABABADABAEHx.DWACABABABAEHx.DVACABACACAFHv.DZABADAFA8ABGx.DbABABAJABABA3ABGw.DeABABACHu.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.D1ABABADHW.DuABACADHc.DrABACAEACABHb.DoACABAEHh.DoAEHk.DnAFHk.DiABACAGABABDhAKBaAJAKAHAhAHACACBY.DgABACAFDhABADAMBEAkADALAPAIAFAXAsABAh.DeACABAFDkAUAyA8ADAHADAwBH.DiADDdAqAfB9ABAEBD.DiAEDXA3ASCIBC.DiAFABABAFABC7ACANA6ARCSABACACADAy.DYAEAGAIABABC9AFAJA8APCjAr.DRABAGAFACAMCdABAhAIABABADA7AOCoAo.DcACACALB_ABAFABAJABAHABAFABAEABAOACAIBJAKCxAm.DSADAFAFACALBwABAEACAOAOABAOAEADACACAHBSAGCzABAKAa.DXAIACANBlADADADANCIAGDCAX.DRAGABAIACAMBjCeAHDIAS.CfAHABACAwABABAEADANBiCeACABACDIAU.CaABAWABAEABAqAOBcABACCgACDMAU.CaAMADACABAFACAGADABAKADAGADABABAHAQACACBYCmABDHAa.BrABAFAFAkAEABAkACAJACAeBQABAJFsAc.ByAEAMADADACATBPBSABALFoAe.BYADANAIAFAPAFACAVBKABABBYFpACABAg.BQA_AFAJAGBFBbFoAl.BHCfBSF1Aj.A-AFABCbBRF9Aj.A6ACABACAGCJAKABBSGDAi.AsAIAFABAEACAFCKBXGJAGABAa.ArARABCZBNGNAFABAa.AzCOABAJA6ALAQGRABABABACAa.AhACANCRAFAFASAEAiAKATGLABADAh.AfAIARCNAUAEADACAhAPANAFAIF9An.AlAFAVCRASACAeAQAWABABABAKFzAo.A7CVATABAJAEAMASAdF6Aq.A-CTAHADAPAGALAKAcGIAn.AuC0AzGUAn.A0CxAuGaAj.A1CvAJACANAQAFGdAi.AzC4ALG_Ab.ASALARC_AFHFAZ.AYKrAN.AgKvAB.AYASKm.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.LQ.";
const MASK_W = 720;
const MASK_H = 360;
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const BG = "#141414";
const DOT_COLOR = "#2BEA8F";
const DOT_COUNT = 36000;
const DOT_SIZE = 0.008;
const RADIUS = 0.99;
const SPIN = (Math.PI * 2) / 60 * 0.3; // OrbitControls autoRotateSpeed 0.3, in rad/s

type PinKind = "user" | "server" | "browser" | "globe" | "shield";

const PINS: { lat: number; lon: number; kind: PinKind }[] = [
  { lat: 37.7749, lon: -122.4194, kind: "user" },
  { lat: 40.7128, lon: -74.006, kind: "server" },
  { lat: 47.6062, lon: -122.3321, kind: "browser" },
  { lat: 41.8781, lon: -87.6298, kind: "globe" },
  { lat: 30.2672, lon: -97.7431, kind: "user" },
  { lat: 25.7617, lon: -80.1918, kind: "browser" },
  { lat: 43.6532, lon: -79.3832, kind: "user" },
  { lat: 19.4326, lon: -99.1332, kind: "globe" },
  { lat: -23.5505, lon: -46.6333, kind: "globe" },
  { lat: -34.6037, lon: -58.3816, kind: "user" },
  { lat: 51.5074, lon: -0.1278, kind: "browser" },
  { lat: 48.8566, lon: 2.3522, kind: "user" },
  { lat: 52.52, lon: 13.405, kind: "server" },
  { lat: 40.4168, lon: -3.7038, kind: "globe" },
  { lat: 59.3293, lon: 18.0686, kind: "globe" },
  { lat: 30.0444, lon: 5.2357, kind: "shield" },
  { lat: 25.2048, lon: 55.2708, kind: "user" },
  { lat: -33.9249, lon: 18.4241, kind: "globe" },
  { lat: 19.076, lon: 72.8777, kind: "user" },
  { lat: 12.9716, lon: 77.5946, kind: "server" },
  { lat: 1.3521, lon: 103.8198, kind: "user" },
  { lat: 22.3193, lon: 114.1694, kind: "browser" },
  { lat: 37.5665, lon: 126.978, kind: "globe" },
  { lat: 35.6762, lon: 139.6503, kind: "server" },
  { lat: -33.8688, lon: 151.2093, kind: "globe" },
];

const ICONS: Record<PinKind, LucideIcon> = {
  user: User,
  server: Server,
  browser: AppWindow,
  globe: Earth,
  shield: ShieldPlus,
};

function decodeLand() {
  const mask = new Uint8Array(MASK_W * MASK_H);
  const rows = LAND.split(".");
  for (let y = 0; y < MASK_H; y++) {
    const row = rows[y];
    let x = 0;
    let land = 0;
    for (let i = 0; i < row.length; i += 2) {
      const run = B64.indexOf(row[i]) * 64 + B64.indexOf(row[i + 1]);
      if (land) mask.fill(1, y * MASK_W + x, y * MASK_W + x + run);
      x += run;
      land ^= 1;
    }
  }
  return mask;
}

/** lat/lon → position on the sphere, same convention as the original's `wc`. */
function toVector(lat: number, lon: number, r: number) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

/** A rounded square tile, corner radius 16.7% of its size. */
function tileGeometry(size: number) {
  const n = size / 2;
  const c = size * 0.167;
  const s = new THREE.Shape();
  s.moveTo(-n + c, -n);
  s.lineTo(n - c, -n);
  s.quadraticCurveTo(n, -n, n, -n + c);
  s.lineTo(n, n - c);
  s.quadraticCurveTo(n, n, n - c, n);
  s.lineTo(-n + c, n);
  s.quadraticCurveTo(-n, n, -n, n - c);
  s.lineTo(-n, -n + c);
  s.quadraticCurveTo(-n, -n, -n + c, -n);
  return new THREE.ShapeGeometry(s);
}

function buildDots() {
  const mask = decodeLand();
  const golden = Math.PI * 2 * ((1 + Math.sqrt(5)) / 2);
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < DOT_COUNT; i++) {
    const phi = Math.acos(1 - (2 * i) / DOT_COUNT);
    const theta = golden * i;
    const p = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
    ).multiplyScalar(RADIUS);
    const lat = 90 - (Math.acos(p.y / RADIUS) * 180) / Math.PI;
    let lon = (Math.atan2(p.z, -p.x) * 180) / Math.PI - 180;
    if (lon < -180) lon += 360;
    const mx = Math.min(MASK_W - 1, Math.floor(((lon + 180) / 360) * MASK_W));
    const my = Math.min(MASK_H - 1, Math.floor(((90 - lat) / 180) * MASK_H));
    if (mask[my * MASK_W + mx]) points.push(p);
  }

  const mesh = new THREE.InstancedMesh(
    tileGeometry(DOT_SIZE),
    new THREE.MeshBasicMaterial({ color: DOT_COLOR, side: THREE.DoubleSide }),
    points.length,
  );
  const o = new THREE.Object3D();
  points.forEach((p, i) => {
    o.position.copy(p);
    o.lookAt(0, 0, 0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/** 24 meridians, the equator, 23 parallels and 12 pole-to-pole circles. */
function buildGraticule(material: THREE.LineBasicMaterial) {
  const group = new THREE.Group();
  const line = (pts: THREE.Vector3[]) =>
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), material));

  for (let m = 0; m < 24; m++) {
    const lon = -180 + (360 / 24) * m;
    const pts = [];
    for (let lat = -90; lat <= 90; lat++) pts.push(toVector(lat, lon, 1));
    line(pts);
  }
  const ring = (lat: number) => {
    const pts = [];
    for (let lon = -180; lon <= 180; lon++) pts.push(toVector(lat, lon, 1));
    line(pts);
  };
  ring(0);
  for (let p = 0; p < 23; p++) {
    const lat = -90 + (180 / 24) * (p + 1);
    if (Math.abs(lat) >= 5) ring(lat);
  }
  for (let d = 0; d < 12; d++) {
    const a = d * 30 * (Math.PI / 180);
    const pts = [];
    for (let deg = 0; deg <= 360; deg += 2) {
      const i = deg * (Math.PI / 180);
      pts.push(new THREE.Vector3(Math.sin(i) * Math.cos(a), Math.cos(i), Math.sin(i) * Math.sin(a)));
    }
    line(pts);
  }
  return group;
}

export default function DotGlobe({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = "block";
    host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG, 2, 4);

    // The original locks OrbitControls to a polar angle of 90°, so its camera at
    // (0, -0.5, 2.75) settles on the equator at the same distance.
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, Math.hypot(0.5, 2.75));
    camera.lookAt(0, 0, 0);

    const lineMaterial = new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.07 });
    const pivot = new THREE.Group();
    const globe = new THREE.Group();
    globe.scale.setScalar(1.2);
    globe.rotation.set(0, 0, -0.25);
    globe.position.set(0, -0.3, 0);
    const dots = buildDots();
    const graticule = buildGraticule(lineMaterial);
    globe.add(dots, graticule);
    pivot.add(globe);
    scene.add(pivot);

    const pins = PINS.map((p) => {
      const pos = toVector(p.lat, p.lon, RADIUS);
      return { pos, normal: pos.clone().normalize(), shown: false };
    });

    let width = 1;
    let height = 1;
    const resize = () => {
      const r = host.getBoundingClientRect();
      width = Math.max(1, r.width);
      height = Math.max(1, r.height);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();

    const world = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const toCamera = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    let spinVelocity = 0;

    const placePins = () => {
      globe.updateWorldMatrix(true, false);
      globe.getWorldQuaternion(quat);
      const fast = Math.abs(spinVelocity) > 0.05 * 60;
      pins.forEach((pin, i) => {
        const el = pinRefs.current[i];
        if (!el) return;
        world.copy(pin.pos);
        globe.localToWorld(world);
        normal.copy(pin.normal).applyQuaternion(quat);
        toCamera.copy(camera.position).sub(world).normalize();
        // Hysteresis: a pin appears past 0.12 and only leaves below 0.02.
        const facing = normal.dot(toCamera);
        pin.shown = (pin.shown ? facing > 0.02 : facing > 0.12) && !fast;
        world.project(camera);
        const x = (world.x * 0.5 + 0.5) * width;
        const y = (-world.y * 0.5 + 0.5) * height;
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        el.dataset.shown = String(pin.shown);
      });
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let dragging = false;
    let lastX = 0;

    const frame = (now: number) => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      if (!dragging) {
        spinVelocity *= Math.pow(0.05, dt);
        pivot.rotation.y += (reduced ? 0 : SPIN) * dt + spinVelocity * dt;
      }
      placePins();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      spinVelocity = 0;
      host.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const delta = (dx / width) * Math.PI;
      pivot.rotation.y += delta;
      spinVelocity = delta * 60;
    };
    const onUp = () => {
      dragging = false;
    };
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);

    const ro = new ResizeObserver(() => {
      resize();
      placePins();
      renderer.render(scene, camera);
    });
    ro.observe(host);
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    io.observe(host);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      dots.geometry.dispose();
      (dots.material as THREE.Material).dispose();
      graticule.children.forEach((c) => (c as THREE.Line).geometry.dispose());
      lineMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={cn(
        "relative h-full w-full cursor-grab touch-pan-y overflow-hidden bg-[#141414] select-none active:cursor-grabbing",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0">
        {PINS.map((pin, i) => {
          const Icon = ICONS[pin.kind];
          const person = pin.kind === "user";
          return (
            <div
              key={`${pin.lat}-${pin.lon}`}
              ref={(el) => {
                pinRefs.current[i] = el;
              }}
              data-shown="false"
              className="group/pin absolute top-0 left-0"
              style={{ transform: "translate3d(-9999px, -9999px, 0)" }}
            >
              <div
                className={cn(
                  "flex size-9 -translate-x-1/2 -translate-y-1/2 scale-0 items-center justify-center rounded-full border opacity-0 backdrop-blur-sm transition duration-200 ease-out group-data-[shown=true]/pin:scale-100 group-data-[shown=true]/pin:opacity-100",
                  person
                    ? "border-[#2BEA8F] bg-[#141414]/90 text-[#2BEA8F]"
                    : "border-white/20 bg-[#2BEA8F]/90 text-[#141414]",
                )}
              >
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
