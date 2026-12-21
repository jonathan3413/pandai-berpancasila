(function () {
  const PD = (window.PD = window.PD || {});
  // Fisher-Yates shuffle (tidak mengubah array asli)
  PD.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  PD.loadQuestions = async function () {
    const r = await PD.loadContent('quiz_questions', 'questions.json', { flag: 'is_active', order: 'code' });
    return r.data.filter(q => Array.isArray(q.options) && q.options.length === 4 && q.correct_index >= 0 && q.correct_index <= 3);
  };
})();
