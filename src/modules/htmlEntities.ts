import type { Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';
import { ENTITY_DECODER_KEY } from '../internal/entityDecoder';

/**
 * Shared `context.data` key used by `referenceLinks` (Phase 2, priority 29)
 * to store parsed link reference definitions per render.
 */
const REF_DEFS_KEY = Symbol.for('tinymarkdown.referenceLinks.defs');

interface RefLinkDef {
  url: string;
  title?: string;
}

/**
 * Matches CommonMark §2.5 numeric decimal, numeric hexadecimal, and HTML5 named
 * character references. Every branch has a disjoint prefix and a strictly bounded
 * quantifier, guaranteeing O(N) linear-time matching with zero ReDoS risk.
 *
 * Subpattern breakdown:
 * - &: Literal ampersand opening delimiter.
 * - (?:#([0-9]{1,7})): Captures 1–7 decimal digits for `&#...;`.
 * - |#[xX]([0-9a-fA-F]{1,6}): Captures 1–6 hex digits for `&#x...;` / `&#X...;`.
 * - |([A-Za-z][A-Za-z0-9]{1,31}): Captures 2–32 char HTML5 named entity identifier.
 * - ;: Mandatory terminating semicolon (CommonMark §2.5 rejects semicolon-less entities).
 */
const ENTITY_REGEX =
  /&(?:#([0-9]{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,31}));/g;

/**
 * Compact WHATWG HTML5 named character reference table (2,125 semicolon-terminated entries).
 * Format: `~`-separated records of `alias1,alias2[=delta36][+suffixIdx]` ordered by base
 * code point: `delta36` is the base-36 delta from the previous entry (omitted when `1`),
 * `+suffixIdx` indexes `ENTITY_SUFFIXES` for the 65 two-codepoint entities, and the 133
 * systematic Mathematical Alphanumeric entries (`[A-Za-z](scr|fr|opf)`, excluding reserved
 * U+2100–214F symbols already in the table) are generated in `getEntityMap()`.
 */
const ENTITY_SUFFIXES = '\u20D2\u20E5j\u200A\u0338\uFE00\u0331\u0333';
const HTML5_ENTITY_TABLE = "Tab=9~NewLine~excl=n~QUOT,quot~num~dollar~percnt~AMP,amp~apos~lpar~rpar~ast,midast~plus~comma~period=2~sol~colon=b~semi~LT,lt~nvlt=0+0~equals~bne=0+1~GT,gt~nvgt=0+0~quest~commat~lbrack,lsqb=r~bsol~rbrack,rsqb~Hat~UnderBar,lowbar~DiacriticalGrave,grave~fjlig=6+2~lbrace,lcub=l~VerticalLine,verbar,vert~rbrace,rcub~NonBreakingSpace,nbsp=z~iexcl~cent~pound~curren~yen~brvbar~sect~Dot,DoubleDot,die,uml~COPY,copy~ordf~laquo~not~shy~REG,circledR,reg~macr,strns~deg~PlusMinus,plusmn,pm~sup2~sup3~DiacriticalAcute,acute~micro~para~CenterDot,centerdot,middot~Cedilla,cedil~sup1~ordm~raquo~frac14~frac12,half~frac34~iquest~Agrave~Aacute~Acirc~Atilde~Auml~Aring,angst~AElig~Ccedil~Egrave~Eacute~Ecirc~Euml~Igrave~Iacute~Icirc~Iuml~ETH~Ntilde~Ograve~Oacute~Ocirc~Otilde~Ouml~times~Oslash~Ugrave~Uacute~Ucirc~Uuml~Yacute~THORN~szlig~agrave~aacute~acirc~atilde~auml~aring~aelig~ccedil~egrave~eacute~ecirc~euml~igrave~iacute~icirc~iuml~eth~ntilde~ograve~oacute~ocirc~otilde~ouml~div,divide~oslash~ugrave~uacute~ucirc~uuml~yacute~thorn~yuml~Amacr~amacr~Abreve~abreve~Aogon~aogon~Cacute~cacute~Ccirc~ccirc~Cdot~cdot~Ccaron~ccaron~Dcaron~dcaron~Dstrok~dstrok~Emacr~emacr~Edot=3~edot~Eogon~eogon~Ecaron~ecaron~Gcirc~gcirc~Gbreve~gbreve~Gdot~gdot~Gcedil~Hcirc=2~hcirc~Hstrok~hstrok~Itilde~itilde~Imacr~imacr~Iogon=3~iogon~Idot~imath,inodot~IJlig~ijlig~Jcirc~jcirc~Kcedil~kcedil~kgreen~Lacute~lacute~Lcedil~lcedil~Lcaron~lcaron~Lmidot~lmidot~Lstrok~lstrok~Nacute~nacute~Ncedil~ncedil~Ncaron~ncaron~napos~ENG~eng~Omacr~omacr~Odblac=3~odblac~OElig~oelig~Racute~racute~Rcedil~rcedil~Rcaron~rcaron~Sacute~sacute~Scirc~scirc~Scedil~scedil~Scaron~scaron~Tcedil~tcedil~Tcaron~tcaron~Tstrok~tstrok~Utilde~utilde~Umacr~umacr~Ubreve~ubreve~Uring~uring~Udblac~udblac~Uogon~uogon~Wcirc~wcirc~Ycirc~ycirc~Yuml~Zacute~zacute~Zdot~zdot~Zcaron~zcaron~fnof=k~imped=z~gacute=1s~jmath=1u~circ=3z~Hacek,caron~Breve,breve=h~DiacriticalDot,dot~ring~ogon~DiacriticalTilde,tilde~DiacriticalDoubleAcute,dblac~DownBreve=1g~Alpha=3k~Beta~Gamma~Delta~Epsilon~Zeta~Eta~Theta~Iota~Kappa~Lambda~Mu~Nu~Xi~Omicron~Pi~Rho~Sigma=2~Tau~Upsilon~Phi~Chi~Psi~Omega,ohm~alpha=8~beta~gamma~delta~epsi,epsilon~zeta~eta~theta~iota~kappa~lambda~mu~nu~xi~omicron~pi~rho~sigmaf,sigmav,varsigma~sigma~tau~upsi,upsilon~phi~chi~psi~omega~thetasym,thetav,vartheta=8~Upsi,upsih~phiv,straightphi,varphi=3~piv,varpi~Gammad=6~digamma,gammad~kappav,varkappa=j~rhov,varrho~epsiv,straightepsilon,varepsilon=4~backepsilon,bepsi~IOcy=b~DJcy~GJcy~Jukcy~DScy~Iukcy~YIcy~Jsercy~LJcy~NJcy~TSHcy~KJcy~Ubrcy=2~DZcy~Acy~Bcy~Vcy~Gcy~Dcy~IEcy~ZHcy~Zcy~Icy~Jcy~Kcy~Lcy~Mcy~Ncy~Ocy~Pcy~Rcy~Scy~Tcy~Ucy~Fcy~KHcy~TScy~CHcy~SHcy~SHCHcy~HARDcy~Ycy~SOFTcy~Ecy~YUcy~YAcy~acy~bcy~vcy~gcy~dcy~iecy~zhcy~zcy~icy~jcy~kcy~lcy~mcy~ncy~ocy~pcy~rcy~scy~tcy~ucy~fcy~khcy~tscy~chcy~shcy~shchcy~hardcy~ycy~softcy~ecy~yucy~yacy~iocy=2~djcy~gjcy~jukcy~dscy~iukcy~yicy~jsercy~ljcy~njcy~tshcy~kjcy~ubrcy=2~dzcy~ensp=5gj~emsp~emsp13~emsp14~numsp=2~puncsp~ThinSpace,thinsp~VeryThinSpace,hairsp~NegativeMediumSpace,NegativeThickSpace,NegativeThinSpace,NegativeVeryThinSpace,ZeroWidthSpace~zwnj~zwj~lrm~rlm~dash,hyphen~ndash=3~mdash~horbar~Verbar,Vert~OpenCurlyQuote,lsquo=2~CloseCurlyQuote,rsquo,rsquor~lsquor,sbquo~OpenCurlyDoubleQuote,ldquo=2~CloseCurlyDoubleQuote,rdquo,rdquor~bdquo,ldquor~dagger=2~Dagger,ddagger~bull,bullet~nldr=3~hellip,mldr~permil=a~pertenk~prime~Prime~tprime~backprime,bprime~lsaquo=4~rsaquo~OverBar,oline=4~caret=3~hybull=2~frasl~bsemi=b~qprime=8~MediumSpace=8~ThickSpace=0+3~NoBreak~ApplyFunction,af~InvisibleTimes,it~InvisibleComma,ic~euro=21~TripleDot,tdot=1b~DotDot~Copf,complexes=12~incare=3~gscr=5~HilbertSpace,Hscr,hamilt~Hfr,Poincareplane~Hopf,quaternions~planckh~hbar,hslash,planck,plankv~Iscr,imagline~Ifr,Im,image,imagpart~Laplacetrf,Lscr,lagran~ell~Nopf,naturals=2~numero~copysr~weierp,wp~Popf,primes~Qopf,rationals~Rscr,realine~Re,Rfr,real,realpart~Ropf,reals~rx~TRADE,trade=4~Zopf,integers=2~mho=3~Zfr,zeetrf~iiota~Bernoullis,Bscr,bernou=3~Cayleys,Cfr~escr=2~Escr,expectation~Fouriertrf,Fscr~Mellintrf,Mscr,phmmat=2~order,orderof,oscr~alefsym,aleph~beth~gimel~daleth~CapitalDifferentialD,DD=d~DifferentialD,dd~ExponentialE,ee,exponentiale~ImaginaryI,ii~frac13=b~frac23~frac15~frac25~frac35~frac45~frac16~frac56~frac18~frac38~frac58~frac78~LeftArrow,ShortLeftArrow,larr,leftarrow,slarr=1e~ShortUpArrow,UpArrow,uarr,uparrow~RightArrow,ShortRightArrow,rarr,rightarrow,srarr~DownArrow,ShortDownArrow,darr,downarrow~LeftRightArrow,harr,leftrightarrow~UpDownArrow,updownarrow,varr~UpperLeftArrow,nwarr,nwarrow~UpperRightArrow,nearr,nearrow~LowerRightArrow,searr,searrow~LowerLeftArrow,swarr,swarrow~nlarr,nleftarrow~nrarr,nrightarrow~rarrw,rightsquigarrow=2~nrarrw=0+4~Larr,twoheadleftarrow~Uarr~Rarr,twoheadrightarrow~Darr~larrtl,leftarrowtail~rarrtl,rightarrowtail~LeftTeeArrow,mapstoleft~UpTeeArrow,mapstoup~RightTeeArrow,map,mapsto~DownTeeArrow,mapstodown~hookleftarrow,larrhk=2~hookrightarrow,rarrhk~larrlp,looparrowleft~looparrowright,rarrlp~harrw,leftrightsquigarrow~nharr,nleftrightarrow~Lsh,lsh=2~Rsh,rsh~ldsh~rdsh~crarr=2~cularr,curvearrowleft~curarr,curvearrowright~circlearrowleft,olarr=3~circlearrowright,orarr~LeftVector,leftharpoonup,lharu~DownLeftVector,leftharpoondown,lhard~RightUpVector,uharr,upharpoonright~LeftUpVector,uharl,upharpoonleft~RightVector,rharu,rightharpoonup~DownRightVector,rhard,rightharpoondown~RightDownVector,dharr,downharpoonright~LeftDownVector,dharl,downharpoonleft~RightArrowLeftArrow,rightleftarrows,rlarr~UpArrowDownArrow,udarr~LeftArrowRightArrow,leftrightarrows,lrarr~leftleftarrows,llarr~upuparrows,uuarr~rightrightarrows,rrarr~ddarr,downdownarrows~ReverseEquilibrium,leftrightharpoons,lrhar~Equilibrium,rightleftharpoons,rlhar~nLeftarrow,nlArr~nLeftrightarrow,nhArr~nRightarrow,nrArr~DoubleLeftArrow,Leftarrow,lArr~DoubleUpArrow,Uparrow,uArr~DoubleRightArrow,Implies,Rightarrow,rArr~DoubleDownArrow,Downarrow,dArr~DoubleLeftRightArrow,Leftrightarrow,hArr,iff~DoubleUpDownArrow,Updownarrow,vArr~nwArr~neArr~seArr~swArr~Lleftarrow,lAarr~Rrightarrow,rAarr~zigrarr=2~LeftArrowBar,larrb=7~RightArrowBar,rarrb~DownArrowUpArrow,duarr=g~loarr=8~roarr~hoarr~ForAll,forall~comp,complement~PartialD,part~npart=0+4~Exists,exist~NotExists,nexist,nexists~empty,emptyset,emptyv,varnothing~Del,nabla=2~Element,in,isin,isinv~NotElement,notin,notinva~ReverseElement,SuchThat,ni,niv=2~NotReverseElement,notni,notniva~Product,prod=3~Coproduct,coprod~Sum,sum~minus~MinusPlus,mnplus,mp~dotplus,plusdo~Backslash,setminus,setmn,smallsetminus,ssetmn=2~lowast~SmallCircle,compfn~Sqrt,radic=2~Proportional,prop,propto,varpropto,vprop=3~infin~angrt~ang,angle~nang=0+0~angmsd,measuredangle~angsph~VerticalBar,mid,shortmid,smid~NotVerticalBar,nmid,nshortmid,nsmid~DoubleVerticalBar,par,parallel,shortparallel,spar~NotDoubleVerticalBar,npar,nparallel,nshortparallel,nspar~and,wedge~or,vee~cap~caps=0+5~cup~cups=0+5~Integral,int~Int~iiint,tint~ContourIntegral,conint,oint~Conint,DoubleContourIntegral~Cconint~cwint~ClockwiseContourIntegral,cwconint~CounterClockwiseContourIntegral,awconint~Therefore,there4,therefore~Because,becaus,because~ratio~Colon,Proportion~dotminus,minusd~mDDot=2~homtht~Tilde,sim,thicksim,thksim~nvsim=0+0~backsim,bsim~race=0+6~ac,mstpos~acE=0+7~acd~VerticalTilde,wr,wreath~NotTilde,nsim~EqualTilde,eqsim,esim~NotEqualTilde,nesim=0+4~TildeEqual,sime,simeq~NotTildeEqual,nsime,nsimeq~TildeFullEqual,cong~simne~NotTildeFullEqual,ncong~TildeTilde,ap,approx,asymp,thickapprox,thkap~NotTildeTilde,nap,napprox~ape,approxeq~apid~napid=0+4~backcong,bcong~CupCap,asympeq~nvap=0+0~Bumpeq,HumpDownHump,bump~NotHumpDownHump,nbump=0+4~HumpEqual,bumpe,bumpeq~NotHumpEqual,nbumpe=0+4~DotEqual,doteq,esdot~nedot=0+4~doteqdot,eDot~efDot,fallingdotseq~erDot,risingdotseq~Assign,colone,coloneq~ecolon,eqcolon~ecir,eqcirc~circeq,cire~wedgeq=2~veeeq~triangleq,trie=2~equest,questeq=3~NotEqual,ne~Congruent,equiv~bnequiv=0+1~NotCongruent,nequiv~le,leq=2~nvle=0+0~GreaterEqual,ge,geq~nvge=0+0~LessFullEqual,lE,leqq~nlE,nleqq=0+4~GreaterFullEqual,gE,geqq~NotGreaterFullEqual,ngE,ngeqq=0+4~lnE,lneqq~lvertneqq,lvnE=0+5~gnE,gneqq~gvertneqq,gvnE=0+5~Lt,NestedLessLess,ll~NotLessLess,nLtv=0+4~nLt=0+0~Gt,NestedGreaterGreater,gg~NotGreaterGreater,nGtv=0+4~nGt=0+0~between,twixt~NotCupCap~NotLess,nless,nlt~NotGreater,ngt,ngtr~NotLessEqual,nle,nleq~NotGreaterEqual,nge,ngeq~LessTilde,lesssim,lsim~GreaterTilde,gsim,gtrsim~NotLessTilde,nlsim~NotGreaterTilde,ngsim~LessGreater,lessgtr,lg~GreaterLess,gl,gtrless~NotLessGreater,ntlg~NotGreaterLess,ntgl~Precedes,pr,prec~Succeeds,sc,succ~PrecedesSlantEqual,prcue,preccurlyeq~SucceedsSlantEqual,sccue,succcurlyeq~PrecedesTilde,precsim,prsim~SucceedsTilde,scsim,succsim~NotSucceedsTilde=0+4~NotPrecedes,npr,nprec~NotSucceeds,nsc,nsucc~sub,subset~NotSubset,nsubset,vnsub=0+0~Superset,sup,supset~NotSuperset,nsupset,vnsup=0+0~nsub~nsup~SubsetEqual,sube,subseteq~SupersetEqual,supe,supseteq~NotSubsetEqual,nsube,nsubseteq~NotSupersetEqual,nsupe,nsupseteq~subne,subsetneq~varsubsetneq,vsubne=0+5~supne,supsetneq~varsupsetneq,vsupne=0+5~cupdot=2~UnionPlus,uplus~SquareSubset,sqsub,sqsubset~NotSquareSubset=0+4~SquareSuperset,sqsup,sqsupset~NotSquareSuperset=0+4~SquareSubsetEqual,sqsube,sqsubseteq~SquareSupersetEqual,sqsupe,sqsupseteq~SquareIntersection,sqcap~sqcaps=0+5~SquareUnion,sqcup~sqcups=0+5~CirclePlus,oplus~CircleMinus,ominus~CircleTimes,otimes~osol~CircleDot,odot~circledcirc,ocir~circledast,oast~circleddash,odash=2~boxplus,plusb~boxminus,minusb~boxtimes,timesb~dotsquare,sdotb~RightTee,vdash~LeftTee,dashv~DownTee,top~UpTee,bot,bottom,perp~models=2~DoubleRightTee,vDash~Vdash~Vvdash~VDash~nvdash~nvDash~nVdash~nVDash~prurel~LeftTriangle,vartriangleleft,vltri=2~RightTriangle,vartriangleright,vrtri~LeftTriangleEqual,ltrie,trianglelefteq~nvltrie=0+0~RightTriangleEqual,rtrie,trianglerighteq~nvrtrie=0+0~origof~imof~multimap,mumap~hercon~intcal,intercal~veebar~barvee=2~angrtvb~lrtri~Wedge,bigwedge,xwedge~Vee,bigvee,xvee~Intersection,bigcap,xcap~Union,bigcup,xcup~Diamond,diam,diamond~sdot~Star,sstarf~divideontimes,divonx~bowtie~ltimes~rtimes~leftthreetimes,lthree~rightthreetimes,rthree~backsimeq,bsime~curlyvee,cuvee~curlywedge,cuwed~Sub,Subset~Sup,Supset~Cap~Cup~fork,pitchfork~epar~lessdot,ltdot~gtdot,gtrdot~Ll~nLl=0+4~Gg,ggg~nGg=0+4~LessEqualGreater,leg,lesseqgtr~lesg=0+5~GreaterEqualLess,gel,gtreqless~gesl=0+5~cuepr,curlyeqprec=3~cuesc,curlyeqsucc~NotPrecedesSlantEqual,nprcue~NotSucceedsSlantEqual,nsccue~NotSquareSubsetEqual,nsqsube~NotSquareSupersetEqual,nsqsupe~lnsim=3~gnsim~precnsim,prnsim~scnsim,succnsim~NotLeftTriangle,nltri,ntriangleleft~NotRightTriangle,nrtri,ntriangleright~NotLeftTriangleEqual,nltrie,ntrianglelefteq~NotRightTriangleEqual,nrtrie,ntrianglerighteq~vellip~ctdot~utdot~dtdot~disin~isinsv~isins~isindot~notindot=0+4~notinvc~notinvb~isinE=2~notinE=0+4~nisd~xnis~nis~notnivc~notnivb~barwed,barwedge=7~Barwed,doublebarwedge~LeftCeiling,lceil=2~RightCeiling,rceil~LeftFloor,lfloor~RightFloor,rfloor~drcrop~dlcrop~urcrop~ulcrop~bnot~profline=2~profsurf~telrec=2~target~ulcorn,ulcorner=6~urcorn,urcorner~dlcorn,llcorner~drcorn,lrcorner~frown,sfrown=3~smile,ssmile~cylcty=a~profalar~topbot=8~ovbar=7~solbar=2~angzarr=1p~lmoust,lmoustache=1g~rmoust,rmoustache~OverBracket,tbrk=3~UnderBracket,bbrk~bbrktbrk~OverParenthesis=12~UnderParenthesis~OverBrace~UnderBrace~trpezium=3~elinters=5~blank=1o~circledS,oS=4l~HorizontalLine,boxh=1k~boxv=2~boxdr=a~boxdl=4~boxur=4~boxul=4~boxvr=4~boxvl=8~boxhd=8~boxhu=8~boxvh=8~boxH=k~boxV~boxdR~boxDr~boxDR~boxdL~boxDl~boxDL~boxuR~boxUr~boxUR~boxuL~boxUl~boxUL~boxvR~boxVr~boxVR~boxvL~boxVl~boxVL~boxHd~boxhD~boxHD~boxHu~boxhU~boxHU~boxvH~boxVh~boxVH~uhblk=k~lhblk=4~block=4~blk14=9~blk12~blk34~Square,squ,square=e~FilledVerySmallSquare,blacksquare,squarf,squf=9~EmptyVerySmallSquare~rect=2~marker~fltns=3~bigtriangleup,xutri=2~blacktriangle,utrif~triangle,utri~blacktriangleright,rtrif=3~rtri,triangleright~bigtriangledown,xdtri=4~blacktriangledown,dtrif~dtri,triangledown~blacktriangleleft,ltrif=3~ltri,triangleleft~loz,lozenge=7~cir~tridot=x~bigcirc,xcirc=3~ultri=9~urtri~lltri~EmptySmallSquare~FilledSmallSquare~bigstar,starf=9~star~phone=8~female=1e~male=2~spades,spadesuit=u~clubs,clubsuit=3~hearts,heartsuit=2~diamondsuit,diams~sung=4~flat=3~natur,natural~sharp~check,checkmark=4k~cross=4~malt,maltese=9~sext=m~VerticalSeparator=y~lbbrk=q~rbbrk~bsolhsub=2d~suphsol~LeftDoubleBracket,lobrk=t~RightDoubleBracket,robrk~LeftAngleBracket,lang,langle~RightAngleBracket,rang,rangle~Lang~Rang~loang~roang~LongLeftArrow,longleftarrow,xlarr=8~LongRightArrow,longrightarrow,xrarr~LongLeftRightArrow,longleftrightarrow,xharr~DoubleLongLeftArrow,Longleftarrow,xlArr~DoubleLongRightArrow,Longrightarrow,xrArr~DoubleLongLeftRightArrow,Longleftrightarrow,xhArr~longmapsto,xmap=2~dzigrarr=3~nvlArr=77~nvrArr~nvHarr~Map~lbarr=7~bkarow,rbarr~lBarr~dbkarow,rBarr~RBarr,drbkarow~DDotrahd~UpArrowBar~DownArrowBar~Rarrtl=3~latail=3~ratail~lAtail~rAtail~larrfs~rarrfs~larrbfs~rarrbfs~nwarhk=3~nearhk~hksearow,searhk~hkswarow,swarhk~nwnear~nesear,toea~seswar,tosa~swnwar~rarrc=9~nrarrc=0+4~cudarrr=2~ldca~rdca~cudarrl~larrpl~curarrm=3~cularrp~rarrpl=8~harrcir=3~Uarrocir~lurdshar~ldrushar~LeftRightVector=3~RightUpDownVector~DownLeftRightVector~LeftUpDownVector~LeftVectorBar~RightVectorBar~RightUpVectorBar~RightDownVectorBar~DownLeftVectorBar~DownRightVectorBar~LeftUpVectorBar~LeftDownVectorBar~LeftTeeVector~RightTeeVector~RightUpTeeVector~RightDownTeeVector~DownLeftTeeVector~DownRightTeeVector~LeftUpTeeVector~LeftDownTeeVector~lHar~uHar~rHar~dHar~luruhar~ldrdhar~ruluhar~rdldhar~lharul~llhard~rharul~lrhard~UpEquilibrium,udhar~ReverseUpEquilibrium,duhar~RoundImplies~erarr~simrarr~larrsim~rarrsim~rarrap~ltlarr~gtrarr=2~subrarr~suplarr=2~lfisht~rfisht~ufisht~dfisht~lopar=6~ropar~lbrke=5~rbrke~lbrkslu~rbrksld~lbrksld~rbrkslu~langd~rangd~lparlt~rpargt~gtlPar~ltrPar~vzigzag=4~vangrt=2~angrtvbd~ange=7~range~dwangle~uwangle~angmsdaa~angmsdab~angmsdac~angmsdad~angmsdae~angmsdaf~angmsdag~angmsdah~bemptyv~demptyv~cemptyv~raemptyv~laemptyv~ohbar~omid~opar~operp=2~olcross=2~odsold~olcir=2~ofcir~olt~ogt~cirscir~cirE~solb~bsolb~boxbox=4~trisb=4~rtriltri~LeftTriangleBar~NotLeftTriangleBar=0+4~RightTriangleBar~NotRightTriangleBar=0+4~iinfin=c~infintie~nvinfin~eparsl=5~smeparsl~eqvparsl~blacklozenge,lozf=6~RuleDelayed=9~dsol=2~bigodot,xodot=a~bigoplus,xoplus~bigotimes,xotime~biguplus,xuplus=2~bigsqcup,xsqcup=2~iiiint,qint=6~fpartint~cirfnint=3~awint~rppolint~scpolint~npolint~pointint~quatint~intlarhk~pluscir=b~plusacir~simplus~plusdu~plussim~plustwo~mcomma=2~minusdu~loplus=3~roplus~Cross~timesd~timesbar~smashp=2~lotimes~rotimes~otimesas~Otimes~odiv~triplus~triminus~tritime~intprod,iprod~amalg=3~capdot~ncup=2~ncap~capand~cupor~cupcap~capcup~cupbrcap~capbrcup~cupcup~capcap~ccups~ccaps~ccupssm=3~And=3~Or~andand~oror~orslope~andslope~andv=2~orv~andd~ord~wedbar=2~sdote=7~simdot=4~congdot=3~ncongdot=0+4~easter~apacir~apE~napE=0+4~eplus~pluse~Esim~Colone~Equal~ddotseq,eDDot=2~equivDD~ltcir~gtcir~ltquest~gtquest~LessSlantEqual,leqslant,les~NotLessSlantEqual,nleqslant,nles=0+4~GreaterSlantEqual,geqslant,ges~NotGreaterSlantEqual,ngeqslant,nges=0+4~lesdot~gesdot~lesdoto~gesdoto~lesdotor~gesdotol~lap,lessapprox~gap,gtrapprox~lne,lneq~gne,gneq~lnap,lnapprox~gnap,gnapprox~lEg,lesseqqgtr~gEl,gtreqqless~lsime~gsime~lsimg~gsiml~lgE~glE~lesges~gesles~els,eqslantless~egs,eqslantgtr~elsdot~egsdot~el~eg~siml=3~simg~simlE~simgE~LessLess~NotNestedLessLess=0+4~GreaterGreater~NotNestedGreaterGreater=0+4~glj=2~gla~ltcc~gtcc~lescc~gescc~smt~lat~smte~smtes=0+5~late~lates=0+5~bumpE~PrecedesEqual,pre,preceq~NotPrecedesEqual,npre,npreceq=0+4~SucceedsEqual,sce,succeq~NotSucceedsEqual,nsce,nsucceq=0+4~prE=3~scE~precneqq,prnE~scnE,succneqq~prap,precapprox~scap,succapprox~precnapprox,prnap~scnap,succnapprox~Pr~Sc~subdot~supdot~subplus~supplus~submult~supmult~subedot~supedot~subE,subseteqq~nsubE,nsubseteqq=0+4~supE,supseteqq~nsupE,nsupseteqq=0+4~subsim~supsim~subnE,subsetneqq=3~varsubsetneqq,vsubnE=0+5~supnE,supsetneqq~varsupsetneqq,vsupnE=0+5~csub=3~csup~csube~csupe~subsup~supsub~subsub~supsup~suphsub~supdsub~forkv~topfork~mlcp~Dashv,DoubleLeftTee=9~Vdashl=2~Barv~vBar~vBarv~Vbar=2~Not~bNot~rnmid~cirmid~midcir~topcir~nhpar~parsim~parsl=a~nparsl=0+1~fflig=1537~filig~fllig~ffilig~ffllig";

/** Lazily populated prototype-safe lookup map for HTML5 named entities. */
let entityMap: Map<string, string> | undefined;

/**
 * Returns the lazily built `Map` of HTML5 named character references.
 * Using `Map` avoids prototype-chain collisions (`__proto__`, `constructor`, `toString`).
 */
function getEntityMap(): Map<string, string> {
  if (!entityMap) {
    entityMap = new Map();
    let cp = 0;
    for (const entry of HTML5_ENTITY_TABLE.split('~')) {
      const plus = entry.indexOf('+');
      const suf = plus !== -1 ? ENTITY_SUFFIXES[+entry.slice(plus + 1)] : '';
      const body = plus !== -1 ? entry.slice(0, plus) : entry;
      const eq = body.indexOf('=');
      cp += eq !== -1 ? parseInt(body.slice(eq + 1), 36) : 1;
      const value = String.fromCodePoint(cp) + suf;
      for (const name of (eq !== -1 ? body.slice(0, eq) : body).split(',')) {
        entityMap.set(name, value);
      }
    }
    for (const [suf, upBase, loBase] of [
      ['scr', 0x1d49c, 0x1d4b6],
      ['fr', 0x1d504, 0x1d51e],
      ['opf', 0x1d538, 0x1d552],
    ] as const) {
      for (let i = 0; i < 26; i++) {
        for (const [base, ch] of [[upBase, 65], [loBase, 97]] as const) {
          const name = String.fromCharCode(ch + i) + suf;
          if (!entityMap.has(name)) entityMap.set(name, String.fromCodePoint(base + i));
        }
      }
    }
  }
  return entityMap;
}

/**
 * Converts a numeric character reference code point to its Unicode string per CommonMark §2.5:
 * - `0`, UTF-16 surrogates (`0xD800`–`0xDFFF`), and values `> 0x10FFFF` become U+FFFD (`\uFFFD`).
 * - `0x1A` (ASCII SUB, TinyMarkdown's internal stash sentinel) is stripped to `''` to preserve
 *   SEC-02 sentinel isolation (`docs/SECURITY.md`).
 */
function decodeCodePoint(cp: number): string {
  if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
    return '\uFFFD';
  }
  if (cp === 0x1a) {
    return '';
  }
  return String.fromCodePoint(cp);
}

/**
 * Decodes a single matched entity into its raw Unicode string, or returns `undefined`
 * if a named reference is not a valid HTML5 entity.
 */
function resolveEntity(
  dec: string | undefined,
  hex: string | undefined,
  named: string | undefined
): string | undefined {
  if (dec !== undefined) return decodeCodePoint(parseInt(dec, 10));
  if (hex !== undefined) return decodeCodePoint(parseInt(hex, 16));
  return getEntityMap().get(named!);
}

/**
 * Decodes valid HTML entities to raw Unicode characters.
 * Used only on Phase-2 `referenceLinks` definitions, which are subsequently validated by
 * `isSafeUrl()` and escaped via `escapeAttr(escapeHtml(...))` before HTML serialization.
 */
export function decodeEntitiesRaw(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(ENTITY_REGEX, (match, dec, hex, named) => {
    const decoded = resolveEntity(dec, hex, named);
    return decoded !== undefined ? decoded : match;
  });
}

/**
 * Opt-in HTML5 entity and numeric character reference plugin module (CommonMark §2.5).
 *
 * Strictly opt-in and never bundled in `basicPreset`, `standardPreset`, or Core Engine
 * due to the ~2,125-entry WHATWG HTML5 named entity table (~11 KB min+gzip).
 *
 * Runs in Phase 3 at priority 25 (after `inlineCode`, `htmlWhitelist`/`htmlUnrestricted`,
 * angle-bracket `autolink`, and `BACKSLASH_ESCAPE_HOOK`, and before Phase-4 `escapeHtml`
 * and Phase-5 formatting). Decoded characters are HTML- and attribute-escaped (`&`, `<`,
 * `>`, `"`) and stashed via sentinels so decoded entities can never inject raw HTML,
 * break attributes, double-decode, or falsely trigger Markdown syntax. A secondary
 * Phase-2 hook (priority 29.5) decodes entities inside `referenceLinks` definitions
 * before Phase-5 `isSafeUrl()` validation and escaping.
 *
 * **Supported syntax:**
 * - HTML5 named character references (all 2,125 WHATWG entries, case-sensitive): `&copy;` → `©`, `&nbsp;` → non-breaking space, `&AElig;` → `Æ`, `&ngE;` → `≧̸`, `&amp;` → `&amp;`
 * - Numeric decimal character references (1–7 digits): `&#35;` → `#`, `&#128512;` → `😀`
 * - Numeric hexadecimal character references (1–6 hex digits): `&#x1F600;` → `😀`, `&#X22;` → `&quot;`
 * - CommonMark §2.5 invalid code point replacement: `&#0;`, surrogates (`&#xD800;`–`&#xDFFF;`), and out-of-range values (`> 0x10FFFF`) → U+FFFD (`\uFFFD`)
 * - Entity decoding inside inline link/image URLs & titles and `referenceLinks` definitions (gated by `isSafeUrl()` and `escapeAttr()`)
 *
 * **Not supported:**
 * - Semicolon-less legacy HTML entities (`&copy`, `&nbsp`) or unknown names (`&MadeUpEntity;`) — intentionally left literal per CommonMark §2.5
 * - Entities inside inline code spans (`` `&copy;` `` → handled by `inlineCode`), code blocks (`codeBlocks` / `indentedCodeBlocks`), raw HTML tags (`htmlWhitelist` / `htmlUnrestricted`), angle-bracket autolinks (`autolink`), or backslash-escaped `\&copy;`
 * - Non-ASCII URL percent-encoding in `links`/`referenceLinks` or entity decoding in fenced `codeBlocks` language info strings
 * - Raw HTML injection via entities (`&lt;script&gt;`, `&#60;script&#62;`) — always re-escaped to safe HTML output; for permitted raw HTML tags use `htmlWhitelist` or `htmlUnrestricted`
 *
 * Example:
 * ```javascript
 * import { tinyMarkdown, htmlEntities } from 'tinymkdown';
 * const md = tinyMarkdown(htmlEntities);
 * md('Copyright &copy; 2026 &#x2014; TinyMarkdown').html();
 * // '<p>Copyright © 2026 — TinyMarkdown</p>'
 * ```
 */
export const htmlEntities: Plugin = [
  {
    phase: 'block',
    priority: 0, // Before commonmarkSpec (priority 1) so opt-in parsers get §2.5 decoding without static coupling
    transform: (blocks, context) => {
      context.data.set(ENTITY_DECODER_KEY, decodeEntitiesRaw);
      return blocks;
    },
  },
  {
    phase: 'inline',
    priority: 25, // After inlineCode (10), htmlWhitelist/htmlUnrestricted (15), autolink (18), BACKSLASH_ESCAPE_HOOK (20)
    transform: (text, context) => {
      if (!text.includes('&')) return text;
      return text.replace(ENTITY_REGEX, (match, dec, hex, named) => {
        const decoded = resolveEntity(dec, hex, named);
        if (decoded === undefined) return match;
        // Re-escape &, <, >, and " before stashing so decoded entities never emit raw HTML or break attributes
        return context.stash(escapeAttr(escapeHtml(decoded)));
      });
    },
  },
  {
    phase: 'block',
    priority: 29.5, // Immediately after referenceLinks (29) so decoded URLs/titles still go through isSafeUrl() & escapeAttr()
    transform: (blocks, context) => {
      const defs = context.data.get(REF_DEFS_KEY) as Map<string, RefLinkDef> | undefined;
      if (defs && defs.size > 0) {
        for (const def of defs.values()) {
          if (def.url.includes('&')) def.url = decodeEntitiesRaw(def.url);
          if (def.title && def.title.includes('&')) def.title = decodeEntitiesRaw(def.title);
        }
      }
      return blocks;
    },
  },
];
