import { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { validateInaphTag } from '../../utils/tagValidator';
import FarmerTabs from '../../components/FarmerTabs';

export default function MyHerd() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [herdData, setHerdData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSpeciesFilter, setSelectedSpeciesFilter] = useState('ALL');
  const [searchTag, setSearchTag] = useState('');

  const [showAddAnimalModal, setShowAddAnimalModal] = useState(false);
  const [showAddVaccineModal, setShowAddVaccineModal] = useState(false);
  const [selectedTagForVaccine, setSelectedTagForVaccine] = useState('');
  const [selectedAnimalIdForVaccine, setSelectedAnimalIdForVaccine] = useState(null);

  const [newTag, setNewTag] = useState('');
  const [tagValidation, setTagValidation] = useState({ isValid: null, reason: null, formatted: null });
  const [newSpecies, setNewSpecies] = useState('Cattle');
  const [newAge, setNewAge] = useState(3);
  const [initialVaccine, setInitialVaccine] = useState('FMD (Foot & Mouth)');
  const [initialVacDate, setInitialVacDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const clean = newTag.trim();
      if (!clean) {
        setTagValidation({ isValid: null, reason: null, formatted: null });
      } else {
        const result = validateInaphTag(clean);
        setTagValidation(result);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [newTag]);

  const [vaccineName, setVaccineName] = useState('FMD (Foot & Mouth)');
  const [vaccineDate, setVaccineDate] = useState(new Date().toISOString().split('T')[0]);
  const [nextDue, setNextDue] = useState('6 Months');
  const [administeredBy, setAdministeredBy] = useState('');

  const fetchHerd = async () => {
    setLoading(true);
    try {
      const data = await api.getHerds();
      setHerdData(data);
    } catch (err) {
      console.error("Error fetching herd:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHerd();
  }, []);

  const handleAddAnimalSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedInput = newTag.trim();
    if (trimmedInput) {
      const validation = validateInaphTag(trimmedInput);
      if (!validation.isValid) {
        setTagValidation(validation);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const finalTag = trimmedInput ? trimmedInput.replace(/[\s-]/g, '') : null;
      await api.addAnimalToHerd({
        tagId: finalTag,
        species: newSpecies,
        name: `${newSpecies}${finalTag ? ` (${finalTag})` : ''}`,
        age: Number(newAge) || 2,
        initial_vaccine: initialVaccine === 'None' ? null : initialVaccine,
        vaccine_date: initialVacDate
      });
      setShowAddAnimalModal(false);
      setNewTag('');
      setTagValidation({ isValid: null, reason: null, formatted: null });
      await fetchHerd();
    } catch (err) {
      alert("Error adding animal: " + (err.message || 'Please check connection'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAnimal = async (animal) => {
    if (!window.confirm(`Are you sure you want to remove ${animal.species} (${animal.tagId}) from your registered herd?`)) {
      return;
    }
    try {
      await api.deleteAnimal(animal.id);
      await fetchHerd();
    } catch (err) {
      alert("Failed to delete animal: " + (err.message || 'Unknown error'));
    }
  };

  const handleAddVaccineSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTagForVaccine) return;
    await api.addVaccinationRecord(selectedTagForVaccine, {
      animalId: selectedAnimalIdForVaccine,
      vaccine: vaccineName,
      date: vaccineDate,
      nextDue: nextDue,
      administeredBy: administeredBy || (user?.role === 'vet' ? user.name : 'Local Veterinary Dispensary')
    });
    setShowAddVaccineModal(false);
    fetchHerd();
  };

  const currentHerd = herdData[0] || {
    ownerName: user?.name || "Registered Livestock Farmer",
    village: user?.village ? `${user.village}, ${user.block}, ${user.district}` : (user?.district ? `${user.district} Sector` : "Registered Livestock Unit"),
    animals: []
  };
  const allAnimals = currentHerd.animals || [];

  const filteredAnimals = allAnimals.filter((animal) => {
    if (selectedSpeciesFilter !== 'ALL' && animal.species.toLowerCase() !== selectedSpeciesFilter.toLowerCase()) {
      return false;
    }
    if (searchTag.trim()) {
      const q = searchTag.toLowerCase();
      const matchTag = animal.tagId?.toLowerCase().includes(q);
      const matchName = animal.name?.toLowerCase().includes(q);
      if (!matchTag && !matchName) return false;
    }
    return true;
  });

  const totalVaccinated = allAnimals.filter(a => a.vaccinations && a.vaccinations.length > 0).length;
  const vacRate = allAnimals.length > 0 ? Math.round((totalVaccinated / allAnimals.length) * 100) : 0;

  return (
    <div className="min-h-screen pb-28 pt-4 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <FarmerTabs />

        <div className="van-card p-6 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-500/40">
                  {t('nationalRegistryBadge')}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>🐄</span>
                <span>{t('myHerdTitle')}</span>
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {currentHerd.ownerName} • 📍 {currentHerd.village || "Registered Livestock Unit"}
              </p>
            </div>

            <button
              onClick={() => setShowAddAnimalModal(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-950/20 transition active:scale-95 self-start sm:self-auto cursor-pointer"
            >
              <span>➕</span>
              <span>{t('addAnimal')}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-slate-500 dark:text-slate-400 text-[11px] block font-bold">{t('totalHerd')}</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">{allAnimals.length}</span>
            </div>
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-emerald-600 dark:text-emerald-400 text-[11px] block font-bold">{t('vaccineCoverage')}</span>
              <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-300">{vacRate}%</span>
            </div>
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-cyan-600 dark:text-cyan-400 text-[11px] block font-bold">{t('healthTracked')}</span>
              <span className="text-lg sm:text-xl font-black text-cyan-600 dark:text-cyan-300">100%</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs">
                🔍
              </span>
              <input
                type="text"
                value={searchTag}
                onChange={(e) => setSearchTag(e.target.value)}
                placeholder={t('searchHerdPlaceholder')}
                className="w-full pl-8 pr-4 py-2 bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {['ALL', 'Cattle', 'Buffalo', 'Goat', 'Sheep'].map(sp => (
                <button
                  key={sp}
                  onClick={() => setSelectedSpeciesFilter(sp)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    selectedSpeciesFilter === sp
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#061A14] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {sp === 'ALL' ? t('catAll') : sp === 'Cattle' ? t('cattle') : sp === 'Buffalo' ? t('buffalo') : sp === 'Goat' ? t('goat') : t('sheep')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="van-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="skeleton-shimmer h-6 w-32" />
                  <div className="skeleton-shimmer h-6 w-20" />
                </div>
                <div className="skeleton-shimmer h-4 w-40" />
                <div className="skeleton-shimmer h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : filteredAnimals.length === 0 ? (
          <div className="van-card p-10 rounded-3xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <span className="text-5xl block mb-1">🐄</span>
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">{t('noAnimals')}</p>
            <button
              onClick={() => setShowAddAnimalModal(true)}
              className="py-3 px-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black rounded-xl cursor-pointer shadow-md"
            >
              {t('addAnimal')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredAnimals.map((animal) => (
              <div
                key={animal.tagId}
                className="van-card rounded-3xl border border-slate-200 dark:border-emerald-500/20 p-5 sm:p-6 shadow-lg hover:border-emerald-500/40 transition-all duration-200 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-black bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-500/40 flex items-center gap-1.5 shadow-xs">
                        <span>🏷️</span>
                        <span>{animal.tagId}</span>
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#061A14] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
                        {animal.species} • {animal.age} {t('yearsOld')}
                      </span>
                    </div>

                    <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{animal.species === 'Buffalo' ? '🐃' : animal.species === 'Goat' ? '🐐' : animal.species === 'Sheep' ? '🐑' : '🐄'}</span>
                      <span>{animal.species}</span>
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedTagForVaccine(animal.tagId);
                        setSelectedAnimalIdForVaccine(animal.id);
                        setAdministeredBy(user?.role === 'vet' ? user.name : 'Local Veterinary Dispensary');
                        setShowAddVaccineModal(true);
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-emerald-50 dark:bg-[#0B251D] dark:hover:bg-emerald-950 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/60 rounded-xl text-xs font-bold transition shrink-0 active:scale-95 cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <span>💉</span>
                      <span>{t('logVaccine')}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteAnimal(animal)}
                      className="p-2 bg-slate-100 hover:bg-rose-50 dark:bg-[#0B251D] dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700 hover:border-rose-500/60 rounded-xl text-xs font-bold transition shrink-0 active:scale-95 cursor-pointer flex items-center justify-center shadow-xs"
                      title="Delete / Remove Animal"
                    >
                      <span>🗑️</span>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-2">
                    💉 {t('vaccineHistory')}:
                  </span>

                  {animal.vaccinations && animal.vaccinations.length > 0 ? (
                    <div className="space-y-2">
                      {animal.vaccinations.map((vac, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-[#061A14]/80 p-3 rounded-2xl border border-slate-200 dark:border-slate-800/80"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-base">🛡️</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {vac.vaccine}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-[11px]">
                            <span>{t('givenDate')}: <strong className="text-slate-800 dark:text-slate-300">{vac.date}</strong></span>
                            {vac.nextDue && (
                              <span className="bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-300 dark:border-emerald-600/50 font-bold">
                                {t('nextDueInterval')}: {vac.nextDue}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                      {t('noVaccines')}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {showAddAnimalModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-[#061A14] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-slate-900 dark:text-white">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>🐄</span>
                  <span>{t('addAnimal')}</span>
                </h3>
                <button
                  onClick={() => setShowAddAnimalModal(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddAnimalSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {t('species')} *
                    </label>
                    <select
                      value={newSpecies}
                      onChange={(e) => setNewSpecies(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      <option value="Cattle">{t('cattle')}</option>
                      <option value="Buffalo">{t('buffalo')}</option>
                      <option value="Goat">{t('goat')}</option>
                      <option value="Sheep">{t('sheep')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {t('ageYears')} *
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={newAge}
                      onChange={(e) => setNewAge(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-[#0B251D]/60 rounded-2xl border border-slate-200 dark:border-slate-800/90 shadow-xs p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span>🏷️</span>
                      <span>{t('inaphTagLabel')}</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">{t('tagHelper')}</span>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      maxLength={14}
                      placeholder="e.g. 1002 9481 0328"
                      className={`w-full bg-white dark:bg-[#061A14] border ${
                        tagValidation.isValid === true
                          ? 'border-emerald-500 focus:ring-emerald-500/50'
                          : tagValidation.isValid === false
                          ? 'border-rose-500 focus:ring-rose-500/50'
                          : 'border-slate-200 dark:border-slate-800 focus:ring-emerald-500/50'
                      } rounded-2xl p-3 pr-10 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-all duration-200`}
                    />

                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none transition-all duration-200">
                      {tagValidation.isValid === true && (
                        <span className="text-emerald-600 dark:text-emerald-400 text-sm font-black transition-all duration-200" title="Valid INAPH Tag">
                          ✓
                        </span>
                      )}
                      {tagValidation.isValid === false && (
                        <span className="text-rose-600 dark:text-rose-400 text-sm font-black transition-all duration-200" title={tagValidation.reason}>
                          ✕
                        </span>
                      )}
                    </div>
                  </div>

                  {tagValidation.isValid === false && (
                    <p className="text-rose-600 dark:text-rose-400 text-xs flex items-center gap-1 font-medium transition-all duration-200">
                      <span>⚠️</span>
                      <span>{tagValidation.reason}</span>
                    </p>
                  )}

                  {tagValidation.isValid === true && (
                    <p className="text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-1 font-medium transition-all duration-200">
                      <span>✓</span>
                      <span>{t('verifiedUid')}: <strong className="font-mono text-emerald-700 dark:text-emerald-300">{tagValidation.formatted}</strong></span>
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      💉 {t('initialVaccineRecord')}
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">{t('optional')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={initialVaccine}
                      onChange={(e) => setInitialVaccine(e.target.value)}
                      className="bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
                    >
                      <option value="FMD (Foot & Mouth)">FMD (Foot & Mouth)</option>
                      <option value="LSD (Lumpy Skin)">LSD (Lumpy Skin)</option>
                      <option value="HS (Hemorrhagic Septicemia)">HS (Hemorrhagic Septicemia)</option>
                      <option value="BQ (Blackquarter)">BQ (Blackquarter)</option>
                      <option value="Brucellosis">Brucellosis</option>
                      <option value="None">{t('noVaccineYet')}</option>
                    </select>

                    <input
                      type="date"
                      value={initialVacDate}
                      onChange={(e) => setInitialVacDate(e.target.value)}
                      disabled={initialVaccine === 'None'}
                      className="bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAddAnimalModal(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting ? (
                      <>
                        <svg className="w-4 h-4 animate-spin inline-block text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>{t('save')}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showAddVaccineModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-[#061A14] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-slate-900 dark:text-white">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>💉</span>
                  <span>{t('addVaccination')}</span>
                </h3>
                <button
                  onClick={() => setShowAddVaccineModal(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 p-3 rounded-2xl border border-emerald-200 dark:border-emerald-500/40">
                Logging for Ear Tag ID: <strong className="font-mono">{selectedTagForVaccine}</strong>
              </div>

              <form onSubmit={handleAddVaccineSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Vaccine Protocol *
                  </label>
                  <select
                    value={vaccineName}
                    onChange={(e) => setVaccineName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-sm font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                  >
                    <option value="FMD (Foot & Mouth)">FMD (Foot & Mouth Disease)</option>
                    <option value="Lumpy Skin Booster">Lumpy Skin Disease (LSD) Booster</option>
                    <option value="HS (Hemorrhagic Septicemia)">HS (Hemorrhagic Septicemia)</option>
                    <option value="BQ (Black Quarter)">BQ (Black Quarter)</option>
                    <option value="Brucellosis S19">Brucellosis S19</option>
                    <option value="PPR (Goat Plague)">PPR (Peste des Petits Ruminants)</option>
                    <option value="Anthrax Spore Vaccine">Anthrax Spore Vaccine</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {t('givenDate')} *
                    </label>
                    <input
                      type="date"
                      value={vaccineDate}
                      onChange={(e) => setVaccineDate(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {t('nextDueInterval')}
                    </label>
                    <input
                      type="text"
                      value={nextDue}
                      onChange={(e) => setNextDue(e.target.value)}
                      placeholder="e.g. 6 Months"
                      className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs font-medium text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {t('administeredByLabel')}
                  </label>
                  <input
                    type="text"
                    value={administeredBy}
                    onChange={(e) => setAdministeredBy(e.target.value)}
                    placeholder="e.g. Dr. Kulkarni (LDO Pune) or Local Veterinary Dispensary"
                    className="w-full bg-slate-50 dark:bg-[#0B251D] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-xs font-medium text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Records clinical provenance & vaccination credit under National Animal Disease Control Programme.
                  </span>
                </div>

                <div className="flex gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAddVaccineModal(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-xs rounded-xl shadow-lg cursor-pointer"
                  >
                    {t('save')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
