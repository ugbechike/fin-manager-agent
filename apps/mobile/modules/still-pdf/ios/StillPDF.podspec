Pod::Spec.new do |s|
  s.name = 'StillPDF'
  s.version = '1.0.0'
  s.summary = 'Local text extraction for reviewed statements'
  s.homepage = 'https://github.com/ugbechike/fin-manager-agent'
  s.author = 'Still'
  s.license = 'Private'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { git: s.homepage + '.git' }
  s.source_files = '**/*.swift'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'NaturalLanguage', 'Vision'
end
