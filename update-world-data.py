#!/usr/bin/env python3
"""Download an offline snapshot of selected World Development Indicators."""
import concurrent.futures
import datetime
import json
import os
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / 'world-development-data.json'
API = 'https://api.worldbank.org/v2/'

# National economic and social context, not individual-level predictions.
INDICATORS = [
    'FP.CPI.TOTL.ZG', 'SL.UEM.TOTL.ZS', 'NY.GDP.MKTP.KD.ZG',
    'NY.GDP.PCAP.CD', 'NE.GDI.TOTL.ZS', 'NE.EXP.GNFS.ZS',
    'GC.DOD.TOTL.GD.ZS', 'FR.INR.RINR', 'BX.KLT.DINV.WD.GD.ZS',
    'SP.POP.TOTL', 'SP.POP.GROW', 'SP.URB.TOTL.IN.ZS', 'SP.DYN.LE00.IN',
    'SP.DYN.TFRT.IN', 'SP.POP.65UP.TO.ZS',
    'SH.DYN.MORT', 'SH.XPD.CHEX.GD.ZS', 'SH.MED.BEDS.ZS', 'SH.H2O.SMDW.ZS',
    'SE.XPD.TOTL.GD.ZS', 'SE.SEC.ENRR', 'SE.TER.ENRR', 'SE.ADT.LITR.ZS',
    'SL.TLF.CACT.ZS', 'SL.AGR.EMPL.ZS', 'SL.SRV.EMPL.ZS', 'IT.NET.USER.ZS',
    'EG.ELC.ACCS.ZS', 'EG.USE.ELEC.KH.PC', 'EG.FEC.RNEW.ZS',
    'AG.LND.FRST.ZS', 'ER.H2O.FWTL.ZS',
]


def get_json(path):
    request = urllib.request.Request(API + path, headers={'User-Agent': 'PFS-offline-data/1.0'})
    with urllib.request.urlopen(request, timeout=90) as response:
        result = json.load(response)
    if not isinstance(result, list) or len(result) != 2 or not isinstance(result[1], list):
        raise ValueError('Invalid World Bank response: ' + path)
    if result[0].get('pages', 0) > 1:
        raise ValueError('Incomplete paginated response: ' + path)
    return result


def download_indicator(code):
    meta = get_json('indicator/' + code + '?format=json')[1]
    if len(meta) != 1 or meta[0].get('id') != code or meta[0].get('source', {}).get('id') != '2':
        raise ValueError('Unexpected indicator metadata: ' + code)
    data = get_json('country/all/indicator/' + code + '?format=json&per_page=30000')
    if data[0].get('sourceid') != '2':
        raise ValueError('Unexpected data source: ' + code)
    entry = meta[0]
    series = {}
    for row in data[1]:
        value = row.get('value')
        country = row.get('countryiso3code')
        year = row.get('date')
        if value is not None and country and year and year.isdigit():
            series.setdefault(country, []).append({'year': int(year), 'value': value})
    return {
        'id': code, 'name': entry['name'], 'description': entry.get('sourceNote', ''),
        'provider': entry.get('sourceOrganization', ''),
        'updated': data[0].get('lastupdated', ''), 'series': series,
    }


def main():
    countries = get_json('country?format=json&per_page=400')[1]
    countries = {
        item['id']: item['name'] for item in countries
        if item.get('region', {}).get('id') != 'NA' and len(item.get('id', '')) == 3
    }
    if not countries:
        raise ValueError('No countries returned')
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        indicators = list(executor.map(download_indicator, INDICATORS))
    for indicator in indicators:
        indicator['series'] = {
            code: rows for code, rows in indicator['series'].items() if code in countries
        }
        if not indicator['series']:
            raise ValueError('No country observations: ' + indicator['id'])
    document = {
        'format': 'pfs-world-development-v1',
        'retrievedUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'source': 'The World Bank: World Development Indicators',
        'terms': 'https://www.worldbank.org/ext/en/legal/terms-conditions/datasets',
        'countries': countries, 'indicators': indicators,
    }
    temporary = None
    try:
        with tempfile.NamedTemporaryFile('w', encoding='utf-8', newline='\n',
                                         dir=ROOT, delete=False) as file:
            temporary = file.name
            json.dump(document, file, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
            file.write('\n')
        os.replace(temporary, OUTPUT)
    finally:
        if temporary and os.path.exists(temporary):
            os.unlink(temporary)
    count = sum(len(rows) for indicator in indicators for rows in indicator['series'].values())
    print(f'{OUTPUT.name}: {len(countries)} countries, {len(indicators)} indicators, '
          f'{count:,} observations, {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
