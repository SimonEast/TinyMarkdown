import type { Plugin } from '../types';
import { escapeAttr, escapeHtml } from '../utils';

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
 * Format: `~`-separated records of `alias1,alias2=decodedUnicodeValue` grouped by decoded
 * value for minimal bundle size. Neither `~` nor `=` ever appears in entity names, and `~`
 * never appears in any HTML5 entity value.
 */
const HTML5_ENTITY_TABLE = "Tab=\t~NewLine=\n~excl=!~QUOT,quot=\"~num=#~dollar=$~percnt=%~AMP,amp=&~apos='~lpar=(~rpar=)~ast,midast=*~plus=+~comma=,~period=.~sol=/~colon=:~semi=;~LT,lt=<~nvlt=<⃒~equals==~bne==⃥~GT,gt=>~nvgt=>⃒~quest=?~commat=@~lbrack,lsqb=[~bsol=\\~rbrack,rsqb=]~Hat=^~UnderBar,lowbar=_~DiacriticalGrave,grave=`~fjlig=fj~lbrace,lcub={~VerticalLine,verbar,vert=|~rbrace,rcub=}~NonBreakingSpace,nbsp= ~iexcl=¡~cent=¢~pound=£~curren=¤~yen=¥~brvbar=¦~sect=§~Dot,DoubleDot,die,uml=¨~COPY,copy=©~ordf=ª~laquo=«~not=¬~shy=­~REG,circledR,reg=®~macr,strns=¯~deg=°~PlusMinus,plusmn,pm=±~sup2=²~sup3=³~DiacriticalAcute,acute=´~micro=µ~para=¶~CenterDot,centerdot,middot=·~Cedilla,cedil=¸~sup1=¹~ordm=º~raquo=»~frac14=¼~frac12,half=½~frac34=¾~iquest=¿~Agrave=À~Aacute=Á~Acirc=Â~Atilde=Ã~Auml=Ä~Aring,angst=Å~AElig=Æ~Ccedil=Ç~Egrave=È~Eacute=É~Ecirc=Ê~Euml=Ë~Igrave=Ì~Iacute=Í~Icirc=Î~Iuml=Ï~ETH=Ð~Ntilde=Ñ~Ograve=Ò~Oacute=Ó~Ocirc=Ô~Otilde=Õ~Ouml=Ö~times=×~Oslash=Ø~Ugrave=Ù~Uacute=Ú~Ucirc=Û~Uuml=Ü~Yacute=Ý~THORN=Þ~szlig=ß~agrave=à~aacute=á~acirc=â~atilde=ã~auml=ä~aring=å~aelig=æ~ccedil=ç~egrave=è~eacute=é~ecirc=ê~euml=ë~igrave=ì~iacute=í~icirc=î~iuml=ï~eth=ð~ntilde=ñ~ograve=ò~oacute=ó~ocirc=ô~otilde=õ~ouml=ö~div,divide=÷~oslash=ø~ugrave=ù~uacute=ú~ucirc=û~uuml=ü~yacute=ý~thorn=þ~yuml=ÿ~Amacr=Ā~amacr=ā~Abreve=Ă~abreve=ă~Aogon=Ą~aogon=ą~Cacute=Ć~cacute=ć~Ccirc=Ĉ~ccirc=ĉ~Cdot=Ċ~cdot=ċ~Ccaron=Č~ccaron=č~Dcaron=Ď~dcaron=ď~Dstrok=Đ~dstrok=đ~Emacr=Ē~emacr=ē~Edot=Ė~edot=ė~Eogon=Ę~eogon=ę~Ecaron=Ě~ecaron=ě~Gcirc=Ĝ~gcirc=ĝ~Gbreve=Ğ~gbreve=ğ~Gdot=Ġ~gdot=ġ~Gcedil=Ģ~Hcirc=Ĥ~hcirc=ĥ~Hstrok=Ħ~hstrok=ħ~Itilde=Ĩ~itilde=ĩ~Imacr=Ī~imacr=ī~Iogon=Į~iogon=į~Idot=İ~imath,inodot=ı~IJlig=Ĳ~ijlig=ĳ~Jcirc=Ĵ~jcirc=ĵ~Kcedil=Ķ~kcedil=ķ~kgreen=ĸ~Lacute=Ĺ~lacute=ĺ~Lcedil=Ļ~lcedil=ļ~Lcaron=Ľ~lcaron=ľ~Lmidot=Ŀ~lmidot=ŀ~Lstrok=Ł~lstrok=ł~Nacute=Ń~nacute=ń~Ncedil=Ņ~ncedil=ņ~Ncaron=Ň~ncaron=ň~napos=ŉ~ENG=Ŋ~eng=ŋ~Omacr=Ō~omacr=ō~Odblac=Ő~odblac=ő~OElig=Œ~oelig=œ~Racute=Ŕ~racute=ŕ~Rcedil=Ŗ~rcedil=ŗ~Rcaron=Ř~rcaron=ř~Sacute=Ś~sacute=ś~Scirc=Ŝ~scirc=ŝ~Scedil=Ş~scedil=ş~Scaron=Š~scaron=š~Tcedil=Ţ~tcedil=ţ~Tcaron=Ť~tcaron=ť~Tstrok=Ŧ~tstrok=ŧ~Utilde=Ũ~utilde=ũ~Umacr=Ū~umacr=ū~Ubreve=Ŭ~ubreve=ŭ~Uring=Ů~uring=ů~Udblac=Ű~udblac=ű~Uogon=Ų~uogon=ų~Wcirc=Ŵ~wcirc=ŵ~Ycirc=Ŷ~ycirc=ŷ~Yuml=Ÿ~Zacute=Ź~zacute=ź~Zdot=Ż~zdot=ż~Zcaron=Ž~zcaron=ž~fnof=ƒ~imped=Ƶ~gacute=ǵ~jmath=ȷ~circ=ˆ~Hacek,caron=ˇ~Breve,breve=˘~DiacriticalDot,dot=˙~ring=˚~ogon=˛~DiacriticalTilde,tilde=˜~DiacriticalDoubleAcute,dblac=˝~DownBreve=̑~Alpha=Α~Beta=Β~Gamma=Γ~Delta=Δ~Epsilon=Ε~Zeta=Ζ~Eta=Η~Theta=Θ~Iota=Ι~Kappa=Κ~Lambda=Λ~Mu=Μ~Nu=Ν~Xi=Ξ~Omicron=Ο~Pi=Π~Rho=Ρ~Sigma=Σ~Tau=Τ~Upsilon=Υ~Phi=Φ~Chi=Χ~Psi=Ψ~Omega,ohm=Ω~alpha=α~beta=β~gamma=γ~delta=δ~epsi,epsilon=ε~zeta=ζ~eta=η~theta=θ~iota=ι~kappa=κ~lambda=λ~mu=μ~nu=ν~xi=ξ~omicron=ο~pi=π~rho=ρ~sigmaf,sigmav,varsigma=ς~sigma=σ~tau=τ~upsi,upsilon=υ~phi=φ~chi=χ~psi=ψ~omega=ω~thetasym,thetav,vartheta=ϑ~Upsi,upsih=ϒ~phiv,straightphi,varphi=ϕ~piv,varpi=ϖ~Gammad=Ϝ~digamma,gammad=ϝ~kappav,varkappa=ϰ~rhov,varrho=ϱ~epsiv,straightepsilon,varepsilon=ϵ~backepsilon,bepsi=϶~IOcy=Ё~DJcy=Ђ~GJcy=Ѓ~Jukcy=Є~DScy=Ѕ~Iukcy=І~YIcy=Ї~Jsercy=Ј~LJcy=Љ~NJcy=Њ~TSHcy=Ћ~KJcy=Ќ~Ubrcy=Ў~DZcy=Џ~Acy=А~Bcy=Б~Vcy=В~Gcy=Г~Dcy=Д~IEcy=Е~ZHcy=Ж~Zcy=З~Icy=И~Jcy=Й~Kcy=К~Lcy=Л~Mcy=М~Ncy=Н~Ocy=О~Pcy=П~Rcy=Р~Scy=С~Tcy=Т~Ucy=У~Fcy=Ф~KHcy=Х~TScy=Ц~CHcy=Ч~SHcy=Ш~SHCHcy=Щ~HARDcy=Ъ~Ycy=Ы~SOFTcy=Ь~Ecy=Э~YUcy=Ю~YAcy=Я~acy=а~bcy=б~vcy=в~gcy=г~dcy=д~iecy=е~zhcy=ж~zcy=з~icy=и~jcy=й~kcy=к~lcy=л~mcy=м~ncy=н~ocy=о~pcy=п~rcy=р~scy=с~tcy=т~ucy=у~fcy=ф~khcy=х~tscy=ц~chcy=ч~shcy=ш~shchcy=щ~hardcy=ъ~ycy=ы~softcy=ь~ecy=э~yucy=ю~yacy=я~iocy=ё~djcy=ђ~gjcy=ѓ~jukcy=є~dscy=ѕ~iukcy=і~yicy=ї~jsercy=ј~ljcy=љ~njcy=њ~tshcy=ћ~kjcy=ќ~ubrcy=ў~dzcy=џ~ensp= ~emsp= ~emsp13= ~emsp14= ~numsp= ~puncsp= ~ThinSpace,thinsp= ~VeryThinSpace,hairsp= ~NegativeMediumSpace,NegativeThickSpace,NegativeThinSpace,NegativeVeryThinSpace,ZeroWidthSpace=​~zwnj=‌~zwj=‍~lrm=‎~rlm=‏~dash,hyphen=‐~ndash=–~mdash=—~horbar=―~Verbar,Vert=‖~OpenCurlyQuote,lsquo=‘~CloseCurlyQuote,rsquo,rsquor=’~lsquor,sbquo=‚~OpenCurlyDoubleQuote,ldquo=“~CloseCurlyDoubleQuote,rdquo,rdquor=”~bdquo,ldquor=„~dagger=†~Dagger,ddagger=‡~bull,bullet=•~nldr=‥~hellip,mldr=…~permil=‰~pertenk=‱~prime=′~Prime=″~tprime=‴~backprime,bprime=‵~lsaquo=‹~rsaquo=›~OverBar,oline=‾~caret=⁁~hybull=⁃~frasl=⁄~bsemi=⁏~qprime=⁗~MediumSpace= ~ThickSpace=  ~NoBreak=⁠~ApplyFunction,af=⁡~InvisibleTimes,it=⁢~InvisibleComma,ic=⁣~euro=€~TripleDot,tdot=⃛~DotDot=⃜~Copf,complexes=ℂ~incare=℅~gscr=ℊ~HilbertSpace,Hscr,hamilt=ℋ~Hfr,Poincareplane=ℌ~Hopf,quaternions=ℍ~planckh=ℎ~hbar,hslash,planck,plankv=ℏ~Iscr,imagline=ℐ~Ifr,Im,image,imagpart=ℑ~Laplacetrf,Lscr,lagran=ℒ~ell=ℓ~Nopf,naturals=ℕ~numero=№~copysr=℗~weierp,wp=℘~Popf,primes=ℙ~Qopf,rationals=ℚ~Rscr,realine=ℛ~Re,Rfr,real,realpart=ℜ~Ropf,reals=ℝ~rx=℞~TRADE,trade=™~Zopf,integers=ℤ~mho=℧~Zfr,zeetrf=ℨ~iiota=℩~Bernoullis,Bscr,bernou=ℬ~Cayleys,Cfr=ℭ~escr=ℯ~Escr,expectation=ℰ~Fouriertrf,Fscr=ℱ~Mellintrf,Mscr,phmmat=ℳ~order,orderof,oscr=ℴ~alefsym,aleph=ℵ~beth=ℶ~gimel=ℷ~daleth=ℸ~CapitalDifferentialD,DD=ⅅ~DifferentialD,dd=ⅆ~ExponentialE,ee,exponentiale=ⅇ~ImaginaryI,ii=ⅈ~frac13=⅓~frac23=⅔~frac15=⅕~frac25=⅖~frac35=⅗~frac45=⅘~frac16=⅙~frac56=⅚~frac18=⅛~frac38=⅜~frac58=⅝~frac78=⅞~LeftArrow,ShortLeftArrow,larr,leftarrow,slarr=←~ShortUpArrow,UpArrow,uarr,uparrow=↑~RightArrow,ShortRightArrow,rarr,rightarrow,srarr=→~DownArrow,ShortDownArrow,darr,downarrow=↓~LeftRightArrow,harr,leftrightarrow=↔~UpDownArrow,updownarrow,varr=↕~UpperLeftArrow,nwarr,nwarrow=↖~UpperRightArrow,nearr,nearrow=↗~LowerRightArrow,searr,searrow=↘~LowerLeftArrow,swarr,swarrow=↙~nlarr,nleftarrow=↚~nrarr,nrightarrow=↛~rarrw,rightsquigarrow=↝~nrarrw=↝̸~Larr,twoheadleftarrow=↞~Uarr=↟~Rarr,twoheadrightarrow=↠~Darr=↡~larrtl,leftarrowtail=↢~rarrtl,rightarrowtail=↣~LeftTeeArrow,mapstoleft=↤~UpTeeArrow,mapstoup=↥~RightTeeArrow,map,mapsto=↦~DownTeeArrow,mapstodown=↧~hookleftarrow,larrhk=↩~hookrightarrow,rarrhk=↪~larrlp,looparrowleft=↫~looparrowright,rarrlp=↬~harrw,leftrightsquigarrow=↭~nharr,nleftrightarrow=↮~Lsh,lsh=↰~Rsh,rsh=↱~ldsh=↲~rdsh=↳~crarr=↵~cularr,curvearrowleft=↶~curarr,curvearrowright=↷~circlearrowleft,olarr=↺~circlearrowright,orarr=↻~LeftVector,leftharpoonup,lharu=↼~DownLeftVector,leftharpoondown,lhard=↽~RightUpVector,uharr,upharpoonright=↾~LeftUpVector,uharl,upharpoonleft=↿~RightVector,rharu,rightharpoonup=⇀~DownRightVector,rhard,rightharpoondown=⇁~RightDownVector,dharr,downharpoonright=⇂~LeftDownVector,dharl,downharpoonleft=⇃~RightArrowLeftArrow,rightleftarrows,rlarr=⇄~UpArrowDownArrow,udarr=⇅~LeftArrowRightArrow,leftrightarrows,lrarr=⇆~leftleftarrows,llarr=⇇~upuparrows,uuarr=⇈~rightrightarrows,rrarr=⇉~ddarr,downdownarrows=⇊~ReverseEquilibrium,leftrightharpoons,lrhar=⇋~Equilibrium,rightleftharpoons,rlhar=⇌~nLeftarrow,nlArr=⇍~nLeftrightarrow,nhArr=⇎~nRightarrow,nrArr=⇏~DoubleLeftArrow,Leftarrow,lArr=⇐~DoubleUpArrow,Uparrow,uArr=⇑~DoubleRightArrow,Implies,Rightarrow,rArr=⇒~DoubleDownArrow,Downarrow,dArr=⇓~DoubleLeftRightArrow,Leftrightarrow,hArr,iff=⇔~DoubleUpDownArrow,Updownarrow,vArr=⇕~nwArr=⇖~neArr=⇗~seArr=⇘~swArr=⇙~Lleftarrow,lAarr=⇚~Rrightarrow,rAarr=⇛~zigrarr=⇝~LeftArrowBar,larrb=⇤~RightArrowBar,rarrb=⇥~DownArrowUpArrow,duarr=⇵~loarr=⇽~roarr=⇾~hoarr=⇿~ForAll,forall=∀~comp,complement=∁~PartialD,part=∂~npart=∂̸~Exists,exist=∃~NotExists,nexist,nexists=∄~empty,emptyset,emptyv,varnothing=∅~Del,nabla=∇~Element,in,isin,isinv=∈~NotElement,notin,notinva=∉~ReverseElement,SuchThat,ni,niv=∋~NotReverseElement,notni,notniva=∌~Product,prod=∏~Coproduct,coprod=∐~Sum,sum=∑~minus=−~MinusPlus,mnplus,mp=∓~dotplus,plusdo=∔~Backslash,setminus,setmn,smallsetminus,ssetmn=∖~lowast=∗~SmallCircle,compfn=∘~Sqrt,radic=√~Proportional,prop,propto,varpropto,vprop=∝~infin=∞~angrt=∟~ang,angle=∠~nang=∠⃒~angmsd,measuredangle=∡~angsph=∢~VerticalBar,mid,shortmid,smid=∣~NotVerticalBar,nmid,nshortmid,nsmid=∤~DoubleVerticalBar,par,parallel,shortparallel,spar=∥~NotDoubleVerticalBar,npar,nparallel,nshortparallel,nspar=∦~and,wedge=∧~or,vee=∨~cap=∩~caps=∩︀~cup=∪~cups=∪︀~Integral,int=∫~Int=∬~iiint,tint=∭~ContourIntegral,conint,oint=∮~Conint,DoubleContourIntegral=∯~Cconint=∰~cwint=∱~ClockwiseContourIntegral,cwconint=∲~CounterClockwiseContourIntegral,awconint=∳~Therefore,there4,therefore=∴~Because,becaus,because=∵~ratio=∶~Colon,Proportion=∷~dotminus,minusd=∸~mDDot=∺~homtht=∻~Tilde,sim,thicksim,thksim=∼~nvsim=∼⃒~backsim,bsim=∽~race=∽̱~ac,mstpos=∾~acE=∾̳~acd=∿~VerticalTilde,wr,wreath=≀~NotTilde,nsim=≁~EqualTilde,eqsim,esim=≂~NotEqualTilde,nesim=≂̸~TildeEqual,sime,simeq=≃~NotTildeEqual,nsime,nsimeq=≄~TildeFullEqual,cong=≅~simne=≆~NotTildeFullEqual,ncong=≇~TildeTilde,ap,approx,asymp,thickapprox,thkap=≈~NotTildeTilde,nap,napprox=≉~ape,approxeq=≊~apid=≋~napid=≋̸~backcong,bcong=≌~CupCap,asympeq=≍~nvap=≍⃒~Bumpeq,HumpDownHump,bump=≎~NotHumpDownHump,nbump=≎̸~HumpEqual,bumpe,bumpeq=≏~NotHumpEqual,nbumpe=≏̸~DotEqual,doteq,esdot=≐~nedot=≐̸~doteqdot,eDot=≑~efDot,fallingdotseq=≒~erDot,risingdotseq=≓~Assign,colone,coloneq=≔~ecolon,eqcolon=≕~ecir,eqcirc=≖~circeq,cire=≗~wedgeq=≙~veeeq=≚~triangleq,trie=≜~equest,questeq=≟~NotEqual,ne=≠~Congruent,equiv=≡~bnequiv=≡⃥~NotCongruent,nequiv=≢~le,leq=≤~nvle=≤⃒~GreaterEqual,ge,geq=≥~nvge=≥⃒~LessFullEqual,lE,leqq=≦~nlE,nleqq=≦̸~GreaterFullEqual,gE,geqq=≧~NotGreaterFullEqual,ngE,ngeqq=≧̸~lnE,lneqq=≨~lvertneqq,lvnE=≨︀~gnE,gneqq=≩~gvertneqq,gvnE=≩︀~Lt,NestedLessLess,ll=≪~NotLessLess,nLtv=≪̸~nLt=≪⃒~Gt,NestedGreaterGreater,gg=≫~NotGreaterGreater,nGtv=≫̸~nGt=≫⃒~between,twixt=≬~NotCupCap=≭~NotLess,nless,nlt=≮~NotGreater,ngt,ngtr=≯~NotLessEqual,nle,nleq=≰~NotGreaterEqual,nge,ngeq=≱~LessTilde,lesssim,lsim=≲~GreaterTilde,gsim,gtrsim=≳~NotLessTilde,nlsim=≴~NotGreaterTilde,ngsim=≵~LessGreater,lessgtr,lg=≶~GreaterLess,gl,gtrless=≷~NotLessGreater,ntlg=≸~NotGreaterLess,ntgl=≹~Precedes,pr,prec=≺~Succeeds,sc,succ=≻~PrecedesSlantEqual,prcue,preccurlyeq=≼~SucceedsSlantEqual,sccue,succcurlyeq=≽~PrecedesTilde,precsim,prsim=≾~SucceedsTilde,scsim,succsim=≿~NotSucceedsTilde=≿̸~NotPrecedes,npr,nprec=⊀~NotSucceeds,nsc,nsucc=⊁~sub,subset=⊂~NotSubset,nsubset,vnsub=⊂⃒~Superset,sup,supset=⊃~NotSuperset,nsupset,vnsup=⊃⃒~nsub=⊄~nsup=⊅~SubsetEqual,sube,subseteq=⊆~SupersetEqual,supe,supseteq=⊇~NotSubsetEqual,nsube,nsubseteq=⊈~NotSupersetEqual,nsupe,nsupseteq=⊉~subne,subsetneq=⊊~varsubsetneq,vsubne=⊊︀~supne,supsetneq=⊋~varsupsetneq,vsupne=⊋︀~cupdot=⊍~UnionPlus,uplus=⊎~SquareSubset,sqsub,sqsubset=⊏~NotSquareSubset=⊏̸~SquareSuperset,sqsup,sqsupset=⊐~NotSquareSuperset=⊐̸~SquareSubsetEqual,sqsube,sqsubseteq=⊑~SquareSupersetEqual,sqsupe,sqsupseteq=⊒~SquareIntersection,sqcap=⊓~sqcaps=⊓︀~SquareUnion,sqcup=⊔~sqcups=⊔︀~CirclePlus,oplus=⊕~CircleMinus,ominus=⊖~CircleTimes,otimes=⊗~osol=⊘~CircleDot,odot=⊙~circledcirc,ocir=⊚~circledast,oast=⊛~circleddash,odash=⊝~boxplus,plusb=⊞~boxminus,minusb=⊟~boxtimes,timesb=⊠~dotsquare,sdotb=⊡~RightTee,vdash=⊢~LeftTee,dashv=⊣~DownTee,top=⊤~UpTee,bot,bottom,perp=⊥~models=⊧~DoubleRightTee,vDash=⊨~Vdash=⊩~Vvdash=⊪~VDash=⊫~nvdash=⊬~nvDash=⊭~nVdash=⊮~nVDash=⊯~prurel=⊰~LeftTriangle,vartriangleleft,vltri=⊲~RightTriangle,vartriangleright,vrtri=⊳~LeftTriangleEqual,ltrie,trianglelefteq=⊴~nvltrie=⊴⃒~RightTriangleEqual,rtrie,trianglerighteq=⊵~nvrtrie=⊵⃒~origof=⊶~imof=⊷~multimap,mumap=⊸~hercon=⊹~intcal,intercal=⊺~veebar=⊻~barvee=⊽~angrtvb=⊾~lrtri=⊿~Wedge,bigwedge,xwedge=⋀~Vee,bigvee,xvee=⋁~Intersection,bigcap,xcap=⋂~Union,bigcup,xcup=⋃~Diamond,diam,diamond=⋄~sdot=⋅~Star,sstarf=⋆~divideontimes,divonx=⋇~bowtie=⋈~ltimes=⋉~rtimes=⋊~leftthreetimes,lthree=⋋~rightthreetimes,rthree=⋌~backsimeq,bsime=⋍~curlyvee,cuvee=⋎~curlywedge,cuwed=⋏~Sub,Subset=⋐~Sup,Supset=⋑~Cap=⋒~Cup=⋓~fork,pitchfork=⋔~epar=⋕~lessdot,ltdot=⋖~gtdot,gtrdot=⋗~Ll=⋘~nLl=⋘̸~Gg,ggg=⋙~nGg=⋙̸~LessEqualGreater,leg,lesseqgtr=⋚~lesg=⋚︀~GreaterEqualLess,gel,gtreqless=⋛~gesl=⋛︀~cuepr,curlyeqprec=⋞~cuesc,curlyeqsucc=⋟~NotPrecedesSlantEqual,nprcue=⋠~NotSucceedsSlantEqual,nsccue=⋡~NotSquareSubsetEqual,nsqsube=⋢~NotSquareSupersetEqual,nsqsupe=⋣~lnsim=⋦~gnsim=⋧~precnsim,prnsim=⋨~scnsim,succnsim=⋩~NotLeftTriangle,nltri,ntriangleleft=⋪~NotRightTriangle,nrtri,ntriangleright=⋫~NotLeftTriangleEqual,nltrie,ntrianglelefteq=⋬~NotRightTriangleEqual,nrtrie,ntrianglerighteq=⋭~vellip=⋮~ctdot=⋯~utdot=⋰~dtdot=⋱~disin=⋲~isinsv=⋳~isins=⋴~isindot=⋵~notindot=⋵̸~notinvc=⋶~notinvb=⋷~isinE=⋹~notinE=⋹̸~nisd=⋺~xnis=⋻~nis=⋼~notnivc=⋽~notnivb=⋾~barwed,barwedge=⌅~Barwed,doublebarwedge=⌆~LeftCeiling,lceil=⌈~RightCeiling,rceil=⌉~LeftFloor,lfloor=⌊~RightFloor,rfloor=⌋~drcrop=⌌~dlcrop=⌍~urcrop=⌎~ulcrop=⌏~bnot=⌐~profline=⌒~profsurf=⌓~telrec=⌕~target=⌖~ulcorn,ulcorner=⌜~urcorn,urcorner=⌝~dlcorn,llcorner=⌞~drcorn,lrcorner=⌟~frown,sfrown=⌢~smile,ssmile=⌣~cylcty=⌭~profalar=⌮~topbot=⌶~ovbar=⌽~solbar=⌿~angzarr=⍼~lmoust,lmoustache=⎰~rmoust,rmoustache=⎱~OverBracket,tbrk=⎴~UnderBracket,bbrk=⎵~bbrktbrk=⎶~OverParenthesis=⏜~UnderParenthesis=⏝~OverBrace=⏞~UnderBrace=⏟~trpezium=⏢~elinters=⏧~blank=␣~circledS,oS=Ⓢ~HorizontalLine,boxh=─~boxv=│~boxdr=┌~boxdl=┐~boxur=└~boxul=┘~boxvr=├~boxvl=┤~boxhd=┬~boxhu=┴~boxvh=┼~boxH=═~boxV=║~boxdR=╒~boxDr=╓~boxDR=╔~boxdL=╕~boxDl=╖~boxDL=╗~boxuR=╘~boxUr=╙~boxUR=╚~boxuL=╛~boxUl=╜~boxUL=╝~boxvR=╞~boxVr=╟~boxVR=╠~boxvL=╡~boxVl=╢~boxVL=╣~boxHd=╤~boxhD=╥~boxHD=╦~boxHu=╧~boxhU=╨~boxHU=╩~boxvH=╪~boxVh=╫~boxVH=╬~uhblk=▀~lhblk=▄~block=█~blk14=░~blk12=▒~blk34=▓~Square,squ,square=□~FilledVerySmallSquare,blacksquare,squarf,squf=▪~EmptyVerySmallSquare=▫~rect=▭~marker=▮~fltns=▱~bigtriangleup,xutri=△~blacktriangle,utrif=▴~triangle,utri=▵~blacktriangleright,rtrif=▸~rtri,triangleright=▹~bigtriangledown,xdtri=▽~blacktriangledown,dtrif=▾~dtri,triangledown=▿~blacktriangleleft,ltrif=◂~ltri,triangleleft=◃~loz,lozenge=◊~cir=○~tridot=◬~bigcirc,xcirc=◯~ultri=◸~urtri=◹~lltri=◺~EmptySmallSquare=◻~FilledSmallSquare=◼~bigstar,starf=★~star=☆~phone=☎~female=♀~male=♂~spades,spadesuit=♠~clubs,clubsuit=♣~hearts,heartsuit=♥~diamondsuit,diams=♦~sung=♪~flat=♭~natur,natural=♮~sharp=♯~check,checkmark=✓~cross=✗~malt,maltese=✠~sext=✶~VerticalSeparator=❘~lbbrk=❲~rbbrk=❳~bsolhsub=⟈~suphsol=⟉~LeftDoubleBracket,lobrk=⟦~RightDoubleBracket,robrk=⟧~LeftAngleBracket,lang,langle=⟨~RightAngleBracket,rang,rangle=⟩~Lang=⟪~Rang=⟫~loang=⟬~roang=⟭~LongLeftArrow,longleftarrow,xlarr=⟵~LongRightArrow,longrightarrow,xrarr=⟶~LongLeftRightArrow,longleftrightarrow,xharr=⟷~DoubleLongLeftArrow,Longleftarrow,xlArr=⟸~DoubleLongRightArrow,Longrightarrow,xrArr=⟹~DoubleLongLeftRightArrow,Longleftrightarrow,xhArr=⟺~longmapsto,xmap=⟼~dzigrarr=⟿~nvlArr=⤂~nvrArr=⤃~nvHarr=⤄~Map=⤅~lbarr=⤌~bkarow,rbarr=⤍~lBarr=⤎~dbkarow,rBarr=⤏~RBarr,drbkarow=⤐~DDotrahd=⤑~UpArrowBar=⤒~DownArrowBar=⤓~Rarrtl=⤖~latail=⤙~ratail=⤚~lAtail=⤛~rAtail=⤜~larrfs=⤝~rarrfs=⤞~larrbfs=⤟~rarrbfs=⤠~nwarhk=⤣~nearhk=⤤~hksearow,searhk=⤥~hkswarow,swarhk=⤦~nwnear=⤧~nesear,toea=⤨~seswar,tosa=⤩~swnwar=⤪~rarrc=⤳~nrarrc=⤳̸~cudarrr=⤵~ldca=⤶~rdca=⤷~cudarrl=⤸~larrpl=⤹~curarrm=⤼~cularrp=⤽~rarrpl=⥅~harrcir=⥈~Uarrocir=⥉~lurdshar=⥊~ldrushar=⥋~LeftRightVector=⥎~RightUpDownVector=⥏~DownLeftRightVector=⥐~LeftUpDownVector=⥑~LeftVectorBar=⥒~RightVectorBar=⥓~RightUpVectorBar=⥔~RightDownVectorBar=⥕~DownLeftVectorBar=⥖~DownRightVectorBar=⥗~LeftUpVectorBar=⥘~LeftDownVectorBar=⥙~LeftTeeVector=⥚~RightTeeVector=⥛~RightUpTeeVector=⥜~RightDownTeeVector=⥝~DownLeftTeeVector=⥞~DownRightTeeVector=⥟~LeftUpTeeVector=⥠~LeftDownTeeVector=⥡~lHar=⥢~uHar=⥣~rHar=⥤~dHar=⥥~luruhar=⥦~ldrdhar=⥧~ruluhar=⥨~rdldhar=⥩~lharul=⥪~llhard=⥫~rharul=⥬~lrhard=⥭~UpEquilibrium,udhar=⥮~ReverseUpEquilibrium,duhar=⥯~RoundImplies=⥰~erarr=⥱~simrarr=⥲~larrsim=⥳~rarrsim=⥴~rarrap=⥵~ltlarr=⥶~gtrarr=⥸~subrarr=⥹~suplarr=⥻~lfisht=⥼~rfisht=⥽~ufisht=⥾~dfisht=⥿~lopar=⦅~ropar=⦆~lbrke=⦋~rbrke=⦌~lbrkslu=⦍~rbrksld=⦎~lbrksld=⦏~rbrkslu=⦐~langd=⦑~rangd=⦒~lparlt=⦓~rpargt=⦔~gtlPar=⦕~ltrPar=⦖~vzigzag=⦚~vangrt=⦜~angrtvbd=⦝~ange=⦤~range=⦥~dwangle=⦦~uwangle=⦧~angmsdaa=⦨~angmsdab=⦩~angmsdac=⦪~angmsdad=⦫~angmsdae=⦬~angmsdaf=⦭~angmsdag=⦮~angmsdah=⦯~bemptyv=⦰~demptyv=⦱~cemptyv=⦲~raemptyv=⦳~laemptyv=⦴~ohbar=⦵~omid=⦶~opar=⦷~operp=⦹~olcross=⦻~odsold=⦼~olcir=⦾~ofcir=⦿~olt=⧀~ogt=⧁~cirscir=⧂~cirE=⧃~solb=⧄~bsolb=⧅~boxbox=⧉~trisb=⧍~rtriltri=⧎~LeftTriangleBar=⧏~NotLeftTriangleBar=⧏̸~RightTriangleBar=⧐~NotRightTriangleBar=⧐̸~iinfin=⧜~infintie=⧝~nvinfin=⧞~eparsl=⧣~smeparsl=⧤~eqvparsl=⧥~blacklozenge,lozf=⧫~RuleDelayed=⧴~dsol=⧶~bigodot,xodot=⨀~bigoplus,xoplus=⨁~bigotimes,xotime=⨂~biguplus,xuplus=⨄~bigsqcup,xsqcup=⨆~iiiint,qint=⨌~fpartint=⨍~cirfnint=⨐~awint=⨑~rppolint=⨒~scpolint=⨓~npolint=⨔~pointint=⨕~quatint=⨖~intlarhk=⨗~pluscir=⨢~plusacir=⨣~simplus=⨤~plusdu=⨥~plussim=⨦~plustwo=⨧~mcomma=⨩~minusdu=⨪~loplus=⨭~roplus=⨮~Cross=⨯~timesd=⨰~timesbar=⨱~smashp=⨳~lotimes=⨴~rotimes=⨵~otimesas=⨶~Otimes=⨷~odiv=⨸~triplus=⨹~triminus=⨺~tritime=⨻~intprod,iprod=⨼~amalg=⨿~capdot=⩀~ncup=⩂~ncap=⩃~capand=⩄~cupor=⩅~cupcap=⩆~capcup=⩇~cupbrcap=⩈~capbrcup=⩉~cupcup=⩊~capcap=⩋~ccups=⩌~ccaps=⩍~ccupssm=⩐~And=⩓~Or=⩔~andand=⩕~oror=⩖~orslope=⩗~andslope=⩘~andv=⩚~orv=⩛~andd=⩜~ord=⩝~wedbar=⩟~sdote=⩦~simdot=⩪~congdot=⩭~ncongdot=⩭̸~easter=⩮~apacir=⩯~apE=⩰~napE=⩰̸~eplus=⩱~pluse=⩲~Esim=⩳~Colone=⩴~Equal=⩵~ddotseq,eDDot=⩷~equivDD=⩸~ltcir=⩹~gtcir=⩺~ltquest=⩻~gtquest=⩼~LessSlantEqual,leqslant,les=⩽~NotLessSlantEqual,nleqslant,nles=⩽̸~GreaterSlantEqual,geqslant,ges=⩾~NotGreaterSlantEqual,ngeqslant,nges=⩾̸~lesdot=⩿~gesdot=⪀~lesdoto=⪁~gesdoto=⪂~lesdotor=⪃~gesdotol=⪄~lap,lessapprox=⪅~gap,gtrapprox=⪆~lne,lneq=⪇~gne,gneq=⪈~lnap,lnapprox=⪉~gnap,gnapprox=⪊~lEg,lesseqqgtr=⪋~gEl,gtreqqless=⪌~lsime=⪍~gsime=⪎~lsimg=⪏~gsiml=⪐~lgE=⪑~glE=⪒~lesges=⪓~gesles=⪔~els,eqslantless=⪕~egs,eqslantgtr=⪖~elsdot=⪗~egsdot=⪘~el=⪙~eg=⪚~siml=⪝~simg=⪞~simlE=⪟~simgE=⪠~LessLess=⪡~NotNestedLessLess=⪡̸~GreaterGreater=⪢~NotNestedGreaterGreater=⪢̸~glj=⪤~gla=⪥~ltcc=⪦~gtcc=⪧~lescc=⪨~gescc=⪩~smt=⪪~lat=⪫~smte=⪬~smtes=⪬︀~late=⪭~lates=⪭︀~bumpE=⪮~PrecedesEqual,pre,preceq=⪯~NotPrecedesEqual,npre,npreceq=⪯̸~SucceedsEqual,sce,succeq=⪰~NotSucceedsEqual,nsce,nsucceq=⪰̸~prE=⪳~scE=⪴~precneqq,prnE=⪵~scnE,succneqq=⪶~prap,precapprox=⪷~scap,succapprox=⪸~precnapprox,prnap=⪹~scnap,succnapprox=⪺~Pr=⪻~Sc=⪼~subdot=⪽~supdot=⪾~subplus=⪿~supplus=⫀~submult=⫁~supmult=⫂~subedot=⫃~supedot=⫄~subE,subseteqq=⫅~nsubE,nsubseteqq=⫅̸~supE,supseteqq=⫆~nsupE,nsupseteqq=⫆̸~subsim=⫇~supsim=⫈~subnE,subsetneqq=⫋~varsubsetneqq,vsubnE=⫋︀~supnE,supsetneqq=⫌~varsupsetneqq,vsupnE=⫌︀~csub=⫏~csup=⫐~csube=⫑~csupe=⫒~subsup=⫓~supsub=⫔~subsub=⫕~supsup=⫖~suphsub=⫗~supdsub=⫘~forkv=⫙~topfork=⫚~mlcp=⫛~Dashv,DoubleLeftTee=⫤~Vdashl=⫦~Barv=⫧~vBar=⫨~vBarv=⫩~Vbar=⫫~Not=⫬~bNot=⫭~rnmid=⫮~cirmid=⫯~midcir=⫰~topcir=⫱~nhpar=⫲~parsim=⫳~parsl=⫽~nparsl=⫽⃥~fflig=ﬀ~filig=ﬁ~fllig=ﬂ~ffilig=ﬃ~ffllig=ﬄ~Ascr=𝒜~Cscr=𝒞~Dscr=𝒟~Gscr=𝒢~Jscr=𝒥~Kscr=𝒦~Nscr=𝒩~Oscr=𝒪~Pscr=𝒫~Qscr=𝒬~Sscr=𝒮~Tscr=𝒯~Uscr=𝒰~Vscr=𝒱~Wscr=𝒲~Xscr=𝒳~Yscr=𝒴~Zscr=𝒵~ascr=𝒶~bscr=𝒷~cscr=𝒸~dscr=𝒹~fscr=𝒻~hscr=𝒽~iscr=𝒾~jscr=𝒿~kscr=𝓀~lscr=𝓁~mscr=𝓂~nscr=𝓃~pscr=𝓅~qscr=𝓆~rscr=𝓇~sscr=𝓈~tscr=𝓉~uscr=𝓊~vscr=𝓋~wscr=𝓌~xscr=𝓍~yscr=𝓎~zscr=𝓏~Afr=𝔄~Bfr=𝔅~Dfr=𝔇~Efr=𝔈~Ffr=𝔉~Gfr=𝔊~Jfr=𝔍~Kfr=𝔎~Lfr=𝔏~Mfr=𝔐~Nfr=𝔑~Ofr=𝔒~Pfr=𝔓~Qfr=𝔔~Sfr=𝔖~Tfr=𝔗~Ufr=𝔘~Vfr=𝔙~Wfr=𝔚~Xfr=𝔛~Yfr=𝔜~afr=𝔞~bfr=𝔟~cfr=𝔠~dfr=𝔡~efr=𝔢~ffr=𝔣~gfr=𝔤~hfr=𝔥~ifr=𝔦~jfr=𝔧~kfr=𝔨~lfr=𝔩~mfr=𝔪~nfr=𝔫~ofr=𝔬~pfr=𝔭~qfr=𝔮~rfr=𝔯~sfr=𝔰~tfr=𝔱~ufr=𝔲~vfr=𝔳~wfr=𝔴~xfr=𝔵~yfr=𝔶~zfr=𝔷~Aopf=𝔸~Bopf=𝔹~Dopf=𝔻~Eopf=𝔼~Fopf=𝔽~Gopf=𝔾~Iopf=𝕀~Jopf=𝕁~Kopf=𝕂~Lopf=𝕃~Mopf=𝕄~Oopf=𝕆~Sopf=𝕊~Topf=𝕋~Uopf=𝕌~Vopf=𝕍~Wopf=𝕎~Xopf=𝕏~Yopf=𝕐~aopf=𝕒~bopf=𝕓~copf=𝕔~dopf=𝕕~eopf=𝕖~fopf=𝕗~gopf=𝕘~hopf=𝕙~iopf=𝕚~jopf=𝕛~kopf=𝕜~lopf=𝕝~mopf=𝕞~nopf=𝕟~oopf=𝕠~popf=𝕡~qopf=𝕢~ropf=𝕣~sopf=𝕤~topf=𝕥~uopf=𝕦~vopf=𝕧~wopf=𝕨~xopf=𝕩~yopf=𝕪~zopf=𝕫";

/** Lazily populated prototype-safe lookup map for HTML5 named entities. */
let entityMap: Map<string, string> | undefined;

/**
 * Returns the lazily built `Map` of HTML5 named character references.
 * Using `Map` avoids prototype-chain collisions (`__proto__`, `constructor`, `toString`).
 */
function getEntityMap(): Map<string, string> {
  if (!entityMap) {
    entityMap = new Map();
    for (const entry of HTML5_ENTITY_TABLE.split('~')) {
      const eq = entry.indexOf('=');
      const value = entry.slice(eq + 1);
      for (const name of entry.slice(0, eq).split(',')) {
        entityMap.set(name, value);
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
  if (named !== undefined) return getEntityMap().get(named);
  return undefined;
}

/**
 * Decodes valid HTML entities to raw Unicode characters.
 * Used only on Phase-2 `referenceLinks` definitions, which are subsequently validated by
 * `isSafeUrl()` and escaped via `escapeAttr(escapeHtml(...))` before HTML serialization.
 */
function decodeEntitiesRaw(text: string): string {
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
 * import { tinyMarkdown, htmlEntities } from 'tinymarkdown';
 * const md = tinyMarkdown(htmlEntities);
 * md('Copyright &copy; 2026 &#x2014; TinyMarkdown').html();
 * // '<p>Copyright © 2026 — TinyMarkdown</p>'
 * ```
 */
export const htmlEntities: Plugin = [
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
