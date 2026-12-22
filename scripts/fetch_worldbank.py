#!/usr/bin/env python3
"""拉取世界银行 GDP(PPP) 人均数据，生成各经济体流量单价指数 (CPP Index)。

用法: python3 scripts/fetch_worldbank.py
输出: data/economies.json
"""
import json
import urllib.request
import ssl
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "economies.json"
OUT.parent.mkdir(parents=True, exist_ok=True)

# ISO2, 中文名, 英文名, 市场档位(世界银行分类近似), 地区
# 这份静态清单只用来给出简称/中文名，数据由世界银行接口补全。
LABELS = {
    "US": ("美国", "United States", "T1", "北美"),
    "GB": ("英国", "United Kingdom", "T1", "欧洲"),
    "CA": ("加拿大", "Canada", "T1", "北美"),
    "AU": ("澳大利亚", "Australia", "T1", "大洋洲"),
    "NZ": ("新西兰", "New Zealand", "T1", "大洋洲"),
    "IE": ("爱尔兰", "Ireland", "T1", "欧洲"),
    "SG": ("新加坡", "Singapore", "T1", "东南亚"),
    "HK": ("中国香港", "Hong Kong SAR, China", "T1", "东亚"),
    "DE": ("德国", "Germany", "T1", "欧洲"),
    "AT": ("奥地利", "Austria", "T1", "欧洲"),
    "BE": ("比利时", "Belgium", "T1", "欧洲"),
    "NL": ("荷兰", "Netherlands", "T1", "欧洲"),
    "CH": ("瑞士", "Switzerland", "T1", "欧洲"),
    "LI": ("列支敦士登", "Liechtenstein", "T1", "欧洲"),
    "LU": ("卢森堡", "Luxembourg", "T1", "欧洲"),
    "NO": ("挪威", "Norway", "T1", "欧洲"),
    "DK": ("丹麦", "Denmark", "T1", "欧洲"),
    "SE": ("瑞典", "Sweden", "T1", "欧洲"),
    "FI": ("芬兰", "Finland", "T1", "欧洲"),
    "IS": ("冰岛", "Iceland", "T1", "欧洲"),
    "FR": ("法国", "France", "T1", "欧洲"),
    "IT": ("意大利", "Italy", "T1", "欧洲"),
    "ES": ("西班牙", "Spain", "T1", "欧洲"),
    "PT": ("葡萄牙", "Portugal", "T1", "欧洲"),
    "PT-PT": ("葡萄牙", "Portugal", "T1", "欧洲"),
    "FR-FR": ("法国", "France", "T1", "欧洲"),
    "JP": ("日本", "Japan", "T1", "东亚"),
    "KR": ("韩国", "Korea, Rep.", "T1", "东亚"),
    "KW": ("科威特", "Kuwait", "T1", "中东"),
    "AE": ("阿联酋", "United Arab Emirates", "T1", "中东"),
    "QA": ("卡塔尔", "Qatar", "T1", "中东"),
    "SA": ("沙特阿拉伯", "Saudi Arabia", "T1", "中东"),
    "IL": ("以色列", "Israel", "T1", "中东"),
    "BH": ("巴林", "Bahrain", "T1", "中东"),
    "OM": ("阿曼", "Oman", "T1", "中东"),
    "CZ": ("捷克", "Czechia", "T2", "欧洲"),
    "EE": ("爱沙尼亚", "Estonia", "T2", "欧洲"),
    "SI": ("斯洛文尼亚", "Slovenia", "T2", "欧洲"),
    "SK": ("斯洛伐克", "Slovak Republic", "T2", "欧洲"),
    "LT": ("立陶宛", "Lithuania", "T2", "欧洲"),
    "LV": ("拉脱维亚", "Latvia", "T2", "欧洲"),
    "GR": ("希腊", "Greece", "T2", "欧洲"),
    "PL": ("波兰", "Poland", "T2", "欧洲"),
    "HU": ("匈牙利", "Hungary", "T2", "欧洲"),
    "HR": ("克罗地亚", "Croatia", "T2", "欧洲"),
    "RO": ("罗马尼亚", "Romania", "T2", "欧洲"),
    "BG": ("保加利亚", "Bulgaria", "T2", "欧洲"),
    "MT": ("马耳他", "Malta", "T2", "欧洲"),
    "CY": ("塞浦路斯", "Cyprus", "T2", "欧洲"),
    "TR": ("土耳其", "Turkiye", "T2", "欧洲"),
    "RU": ("俄罗斯", "Russian Federation", "T2", "欧洲"),
    "MX": ("墨西哥", "Mexico", "T2", "拉美"),
    "BR": ("巴西", "Brazil", "T2", "拉美"),
    "AR": ("阿根廷", "Argentina", "T2", "拉美"),
    "CL": ("智利", "Chile", "T2", "拉美"),
    "UY": ("乌拉圭", "Uruguay", "T2", "拉美"),
    "CR": ("哥斯达黎加", "Costa Rica", "T2", "拉美"),
    "PA": ("巴拿马", "Panama", "T2", "拉美"),
    "CO": ("哥伦比亚", "Colombia", "T2", "拉美"),
    "PE": ("秘鲁", "Peru", "T2", "拉美"),
    "MY": ("马来西亚", "Malaysia", "T2", "东南亚"),
    "TH": ("泰国", "Thailand", "T2", "东南亚"),
    "CN": ("中国大陆", "China", "T2", "东亚"),
    "TW": ("中国台湾", "Taiwan, China", "T2", "东亚"),
    "ZA": ("南非", "South Africa", "T2", "非洲"),
    "MA": ("摩洛哥", "Morocco", "T2", "非洲"),
    "EG": ("埃及", "Egypt, Arab Rep.", "T2", "非洲"),
    "NA": ("纳米比亚", "Namibia", "T2", "非洲"),
    "ID": ("印度尼西亚", "Indonesia", "T3", "东南亚"),
    "VN": ("越南", "Viet Nam", "T3", "东南亚"),
    "PH": ("菲律宾", "Philippines", "T3", "东南亚"),
    "IN": ("印度", "India", "T3", "南亚"),
    "PK": ("巴基斯坦", "Pakistan", "T3", "南亚"),
    "BD": ("孟加拉国", "Bangladesh", "T3", "南亚"),
    "LK": ("斯里兰卡", "Sri Lanka", "T3", "南亚"),
    "NP": ("尼泊尔", "Nepal", "T3", "南亚"),
    "KH": ("柬埔寨", "Cambodia", "T3", "东南亚"),
    "MM": ("缅甸", "Myanmar", "T3", "东南亚"),
    "LA": ("老挝", "Lao PDR", "T3", "东南亚"),
    "NG": ("尼日利亚", "Nigeria", "T3", "非洲"),
    "KE": ("肯尼亚", "Kenya", "T3", "非洲"),
    "GH": ("加纳", "Ghana", "T3", "非洲"),
    "TZ": ("坦桑尼亚", "Tanzania", "T3", "非洲"),
    "ET": ("埃塞俄比亚", "Ethiopia", "T3", "非洲"),
    "MZ": ("莫桑比克", "Mozambique", "T3", "非洲"),
    "UA": ("乌克兰", "Ukraine", "T3", "欧洲"),
    "BY": ("白俄罗斯", "Belarus", "T3", "欧洲"),
    "RS": ("塞尔维亚", "Serbia", "T3", "欧洲"),
}

# 世界银行接口的国家代码（部分中国台湾/香港等用别名）
WB_CODE = {
    "HK": "HKG",
    "TW": "TWN",
}


def fetch(indicator: str, iso: str, year: str = "2023"):
    code = WB_CODE.get(iso, iso)
    url = f"https://api.worldbank.org/v2/country/{code}/indicator/{indicator}?format=json&date={year}&per_page=10"
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(url, timeout=25, context=ctx) as r:
            data = json.loads(r.read().decode("utf-8"))
        if isinstance(data, list) and len(data) > 1 and data[1]:
            for row in data[1]:
                if row.get("value") is not None:
                    return row["value"]
    except Exception as e:  # noqa: BLE001
        print(f"  ! {iso} {indicator}: {e}")
    return None


def main():
    # 注意：LABELS 里的键是 ISO2；部分条目写了两遍，去重后保留一个。
    items = []
    for iso, (zh, en, tier, region) in LABELS.items():
        if "-" in iso:
            continue
        gdp = fetch("NY.GDP.PCAP.PP.CD", iso, "2023")
        gdp = gdp or fetch("NY.GDP.PCAP.PP.CD", iso, "2022")
        if gdp is None:
            gdp = fetch("NY.GDP.PCAP.PP.CD", iso, "2024")
        if gdp is None:
            print(f"  - {iso} 无 GDP 数据，跳过")
            continue
        items.append(
            {
                "iso": iso,
                "zh": zh,
                "en": en,
                "tier": tier,
                "region": region,
                "gdpPppPc": round(float(gdp), 0),
            }
        )
        print(f"  + {iso} {en}: ${gdp:,.0f}")

    if not items:
        raise SystemExit("没有拿到任何经济体数据")

    max_gdp = max(i["gdpPppPc"] for i in items)
    for i in items:
        # 流量单价指数：对 GDP(PPP) 人均做归一（0~100），并给 0.5 的底
        i["cpp"] = round(max(0.5, 100 * i["gdpPppPc"] / max_gdp), 1)
        i["tierLabel"] = {"T1": "高净值", "T2": "成长", "T3": "走量"}[i["tier"]]

    items.sort(key=lambda x: -x["cpp"])
    payload = {
        "generatedAt": "2026-12-22",
        "source": "World Bank API, NY.GDP.PCAP.PP.CD (GDP per capita, PPP, current international $), 2023 或最近可得年份",
        "method": "cpp = max(0.5, 100 × gdpPppPc / max(gdpPppPc))；用于近似“流量单价指数”，非 Semrush 官方 CPC。",
        "count": len(items),
        "economies": items,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n写入 {OUT}，共 {len(items)} 个经济体")


if __name__ == "__main__":
    main()
