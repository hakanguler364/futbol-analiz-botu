"""Offline provider fixtures and shared dashboard regression checks."""
import datetime
from collections import Counter
import json
import subprocess
from unittest.mock import patch
import app
from app import ESPN_LEAGUES, SOCCERWAY_LEAGUES, SOCCERWAY_HISTORY_GROUPS, iddaa_league_codes, soccerway_recent, openliga_recent, espn_recent
allcodes = set(ESPN_LEAGUES) | set(iddaa_league_codes().values())
sw = set(SOCCERWAY_LEAGUES) | set(SOCCERWAY_HISTORY_GROUPS)
soccerway_events = lambda league: {i: (datetime.datetime(2026, 11, i), dict(AB='3', PX='x', PY='y', CX='X', AF='Y', AG='2', AH='1', BA='1', BB='0', BC='1', BD='1')) for i in range(1, 9)}
teams = [dict(team=dict(id=k, displayName=k), score=g, homeAway=v, linescores=[dict(period=1, value=h)]) for k, g, v, h in [('X', 2, 'home', 1), ('Y', 1, 'away', 0)]]
comp = dict(competitors=teams, status=dict(type=dict(completed=True)))

def espn_history_json(url, timeout):
    if 'summary?' in url:
        return dict(header=dict(competitions=[comp]))
    return dict(events=[dict(id=str(i), date=f'2026-11-{i:02d}T12:00:00', competitions=[comp]) for i in range(1, 9)])

def openliga_season(day):
    return [dict(matchDateTimeUTC=f'2026-11-{i:02d}T12:00:00', team1=dict(teamId='X', teamName='X'), team2=dict(teamId='Y', teamName='Y'), matchIsFinished=True, matchResults=[dict(resultTypeID=j, pointsTeam1=j, pointsTeam2=j - 1) for j in [1, 2]]) for i in range(1, 9)]

@patch.multiple(app, soccerway_events=soccerway_events, espn_history_json=espn_history_json, openliga_season=openliga_season)
def run():
    counts = Counter()
    for league in sorted(allcodes):
        m = dict(espn_league=league, utcDate='2026-12-20', homeTeam=dict(name='X', openliga_id='X'), awayTeam=dict(name='Y', openliga_id='Y'), home_espn_id='X', away_espn_id='Y')
        fn = soccerway_recent if league in sw else openliga_recent if league == 'ger.3' else espn_recent
        for side in ['home', 'away']:
            r = fn(m, side)
            assert r['venue_count'] == 8
            counts[fn.__name__, r['first_half_count']] += 1
            assert r['first_half_count'] == 8, league
            assert r['first_half_scored'] == (8 if side == 'home' else 0)
            assert r['first_half_conceded'] == (0 if side == 'home' else 8)
            assert r['venue_scored'] == (16 if side == 'home' else 8)
    print(len(allcodes), counts)
    with patch.object(app, 'soccerway_events', return_value={1: (None, dict(CX='X', PX='1')), 2: (None, dict(CX='X', PX='2'))}):
        assert soccerway_recent(m, 'home') is None
    with patch.object(app, 'espn_history_json', return_value=dict(events=[dict(id=1, date='2026-10-01', league='cup', competitions=[comp]), dict(id=2, date='2025-10-01', league='ita.3', competitions=[comp])])):
        assert not espn_recent(dict(m, espn_league='ita.3'), 'home')['games']
    assert not app.iddaa_close_team_name('sampleunited', 'sampleunitedb')
    with patch.object(app, 'sportsdb_json', return_value={'teams': [{'strTeam': 'X', 'idTeam': str(i)} for i in range(2)]}):
        assert app.sportsdb_recent(m, 'home') is None
        assert app.sportsdb_head_to_head(m) is None
    assert app.soccerway_scores(dict(AB='3', AG='0', AH='0', BA='0', BB='0'))['half'] == (0, 0)
    regular = dict(AB='3', AC='3', AG='1', AH='6', BC='0', BD='4')
    assert app.soccerway_scores(regular)['half'] == (1, 2)
    assert app.soccerway_scores(dict(regular, AH='2', BD='1'))['half'] == (1, 1)
    for changes in [dict(AC='10'), dict(BE='0'), dict(BA='1'), dict(BC='2'), dict(BD='')]:
        assert 'half' not in app.soccerway_scores(dict(regular, **changes))
    for extra in [{}, {'BA': 1}, {'BA': 2, 'BB': 0}, {'BA': 1, 'BB': 0, 'BC': 1, 'BD': 0}]:
        assert 'half' not in app.soccerway_scores(dict(AB='3', AG=1, AH=0, **extra))
    history = [dict(date=f'2026-09-{i:02d}', home_goals=int(i > 2), away_goals=0, at_home=i <= 5) for i in range(1, 13)]
    h = app.validated_rivalry(dict(games=history + history + [dict(history[0], date='2026-12-20')]), '2026-12-20')
    assert h['count'] == 10 and h['home_wins'] == 10 and (h['venue_last5']['draws'] == 2)
    assert app.validated_rivalry(dict(games=[history[0], dict(history[0], away_goals=2)]), '2026-12-20')['count'] == 0
    m['espn_league'] = 'ita.3'
    a, b = [soccerway_recent(m, side) for side in ('home', 'away')]
    assert app.summarize_team_games(a['games'] * 2, 'home')['count'] == 8
    assert app.summarize_team_games([a['games'][0], dict(a['games'][0], scored=5)], 'home')['count'] == 0
    data = dict(home='X', away='Y', date=m['utcDate'], sections=dict(home_last5=a, away_last5=b, head_to_head_last10=h))

    def render():
        script = app.ANALYSIS_VIEW + '\nconsole.log(JSON.stringify(analysisView(' + json.dumps(data) + ',null)));'
        return json.loads(subprocess.check_output(['node'], input=script.encode()))
    view = render()
    assert view['scores']['half05'] is not None and '%100' in view['html'] and ('%0' in view['html'])
    assert app.complete_match_data(data)
    a['venue_games'][0]['first_half_scored'] = None
    view = render()
    assert view['scores']['half05'] is None and view['systemPrediction']['half05']['value'] is None
    with patch.dict(app.CACHE, {("half_index",): {"ita.3": [[time.isoformat(), fields] for time, fields in soccerway_events("ita.3").values()]}}):
        restored = app.restore_saved_halves(data, "ita.3")
        assert restored["sections"]["home_last5"]["first_half_count"] == 8
        assert restored["sections"]["home_last5"]["venue_games"][0]["first_half_scored"] == 1
    for alias, short in app.TEAM_HISTORY_ALIASES["ita.3"].items():
        base = dict(a['venue_games'][0], opponent=alias)
        source = dict(base, opponent=short, first_half_scored=1)
        primary = app.summarize_team_games([base], "home")
        def recover(*rows):
            return app.supplement_halves(m, primary, dict(venue_games=rows))
        assert recover(source)["first_half_count"] == 1, alias
        assert recover(source, dict(source, first_half_scored=0)) is primary
        for change in (dict(scored=3), dict(venue="away"), dict(date="2026-10-01")):
            assert recover(dict(source, **change)) is primary
        assert app.supplement_halves(dict(m, espn_league="ita.2"), primary,
                                     dict(venue_games=[source])) is primary
        fields = dict(AB="3", CX=short, AF="Y", PX="x", PY="y", AG="2", AH="1", BA="1", BB="0")
        index = {"ita.3": [["2026-11-01T12:00:00Z", fields]]}
        saved = dict(data, home=alias, sections=dict(home_last5={}, away_last5=b))
        with patch.dict(app.CACHE, {("half_index",): index}):
            fixed = app.restore_saved_halves(saved, "ita.3")
            assert fixed["sections"]["home_last5"]["first_half_count"] == 1
            assert not saved["sections"]["home_last5"]
    assert '(7/7)' in view['html'] and (not app.complete_match_data(data))
    a['venue_games'][0]['first_half_scored'] = 1
    data['season_goals'] = dict(home=dict(count=9, scored=16, conceded=8), away=b)
    assert all((v is None for v in render()['scores'].values())) and (not app.complete_match_data(data))
    data['season_goals']['home'].update(count=8, scored=17)
    assert all((v is None for v in render()['scores'].values()))
    data['prematch'] = dict(scores=dict(half05=81), ready=dict(half05=True))
    assert render()['scores']['half05'] == 81
    print('All checks passed')
if __name__ == '__main__':
    run()

